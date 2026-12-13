/**
 * DevNexus Canonical GitHub Repository Deduplication Service
 *
 * Uses GitHub's immutable numeric repository ID (`id` / `repo_id`) as the single
 * canonical identity key across API fetches, multi-query search merges, pagination,
 * SQLite storage/synchronization, cache merges, and frontend rendering.
 */

'use strict';

/**
 * Normalize a raw GitHub repository ID (number, numeric string, or repo object)
 * into a canonical positive integer string (leading zeros stripped).
 * Returns null if no valid immutable numeric repository ID is present.
 *
 * @param {number|string|object|null|undefined} input
 * @returns {string|null}
 */
function normalizeRepoId(input) {
  let raw = input;
  if (input && typeof input === 'object') {
    raw = input.repo_id !== undefined && input.repo_id !== null
      ? input.repo_id
      : (input.repoId !== undefined && input.repoId !== null ? input.repoId : input.id);
  }

  if (raw === null || raw === undefined || typeof raw === 'boolean') {
    return null;
  }

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0 || !Number.isInteger(raw)) {
      return null;
    }
    return String(raw);
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!/^0*[1-9]\d*$/.test(trimmed)) {
      return null;
    }
    return trimmed.replace(/^0+/, '');
  }

  return null;
}

/**
 * Parse a timestamp into epoch milliseconds for freshness comparisons.
 *
 * @param {string|number|Date|null|undefined} value
 * @returns {number}
 */
function parseRepoTimestamp(value) {
  if (!value) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const ms = Date.parse(String(value));
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Extract the freshest recognizable timestamp from a repository object.
 *
 * @param {object} repo
 * @returns {number}
 */
function getRepoFreshnessMs(repo) {
  if (!repo || typeof repo !== 'object') return 0;
  return Math.max(
    parseRepoTimestamp(repo.updatedAtExact),
    parseRepoTimestamp(repo.updated_at),
    parseRepoTimestamp(repo.pushedAt),
    parseRepoTimestamp(repo.pushed_at),
    parseRepoTimestamp(repo.syncedAt),
    parseRepoTimestamp(repo.synced_at),
    parseRepoTimestamp(repo.updatedAt)
  );
}

function normalizeText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function isPlaceholderDescription(desc) {
  const clean = normalizeText(desc).toLowerCase();
  return !clean || clean === 'no description provided.';
}

/**
 * Merge two representations of the same GitHub repository (same canonical ID),
 * keeping the fresher metadata (important for renamed repositories) while
 * filling empty/missing fields from the sibling record.
 *
 * @param {object} existing
 * @param {object} incoming
 * @returns {object}
 */
function mergeRepositoryRecord(existing, incoming) {
  if (!existing) return incoming;
  if (!incoming) return existing;

  const existingMs = getRepoFreshnessMs(existing);
  const incomingMs = getRepoFreshnessMs(incoming);
  const preferIncoming = incomingMs >= existingMs;

  const primary = preferIncoming ? incoming : existing;
  const secondary = preferIncoming ? existing : incoming;
  const canonicalId = normalizeRepoId(primary) || normalizeRepoId(secondary);

  const merged = {
    ...secondary,
    ...primary
  };

  if (canonicalId) {
    merged.id = typeof primary.id === 'number' || typeof secondary.id === 'number'
      ? Number(canonicalId)
      : canonicalId;
    if (Object.prototype.hasOwnProperty.call(primary, 'repoId') || Object.prototype.hasOwnProperty.call(secondary, 'repoId')) {
      merged.repoId = canonicalId;
    }
    if (Object.prototype.hasOwnProperty.call(primary, 'repo_id') || Object.prototype.hasOwnProperty.call(secondary, 'repo_id')) {
      merged.repo_id = canonicalId;
    }
  }

  // Keep richer description/language/license/topics if primary has placeholders
  if (isPlaceholderDescription(primary.description) && !isPlaceholderDescription(secondary.description)) {
    merged.description = secondary.description;
  }

  if ((!primary.language || primary.language === 'Other') && secondary.language && secondary.language !== 'Other') {
    merged.language = secondary.language;
    merged.languageColor = secondary.languageColor || secondary.language_color || merged.languageColor;
  }

  const primaryTopics = Array.isArray(primary.topics) ? primary.topics : [];
  const secondaryTopics = Array.isArray(secondary.topics) ? secondary.topics : [];
  if (primaryTopics.length === 0 && secondaryTopics.length > 0) {
    merged.topics = secondaryTopics.slice();
  }

  if (!primary.license && secondary.license) {
    merged.license = secondary.license;
  }

  if (!primary.health && secondary.health) {
    merged.health = secondary.health;
  }

  // Preserve computed compatibility fields if present on either record
  if (merged.compatibilityScore === undefined && secondary.compatibilityScore !== undefined) {
    merged.compatibilityScore = secondary.compatibilityScore;
    merged.matchedSkills = secondary.matchedSkills;
    merged.requiredSkills = secondary.requiredSkills;
    merged.missingSkills = secondary.missingSkills;
    merged.matchReason = secondary.matchReason;
    merged.totalSkills = secondary.totalSkills;
  }

  return merged;
}

/**
 * Deduplicate an array of repository objects using normalized canonical GitHub ID.
 * When `seenIds` is provided, repositories already present in `seenIds` are skipped
 * (ideal for cross-page pagination deduplication); newly retained IDs are added to `seenIds`.
 *
 * @param {Array<object>} repos
 * @param {object} [options]
 * @param {Set<string>} [options.seenIds]
 * @param {boolean} [options.preferFresher=true]
 * @param {boolean} [options.skipInvalid=true]
 * @returns {Array<object>}
 */
function deduplicateRepositories(repos, { seenIds = null, preferFresher = true, skipInvalid = true } = {}) {
  if (!Array.isArray(repos) || repos.length === 0) return [];

  const indexById = new Map();
  const deduped = [];

  for (const rawRepo of repos) {
    if (!rawRepo || typeof rawRepo !== 'object') continue;
    const canonicalId = normalizeRepoId(rawRepo);
    if (!canonicalId) {
      if (!skipInvalid) {
        deduped.push(rawRepo);
      }
      continue;
    }

    if (seenIds && seenIds.has(canonicalId)) {
      if (preferFresher && indexById.has(canonicalId)) {
        const idx = indexById.get(canonicalId);
        deduped[idx] = mergeRepositoryRecord(deduped[idx], rawRepo);
      }
      continue;
    }

    if (indexById.has(canonicalId)) {
      if (preferFresher) {
        const idx = indexById.get(canonicalId);
        deduped[idx] = mergeRepositoryRecord(deduped[idx], rawRepo);
      }
      continue;
    }

    const normalizedEntry = { ...rawRepo };
    normalizedEntry.id = typeof rawRepo.id === 'number' && Number.isSafeInteger(Number(canonicalId))
      ? Number(canonicalId)
      : (rawRepo.id !== undefined && rawRepo.id !== null
          ? (typeof rawRepo.id === 'number' ? rawRepo.id : canonicalId)
          : canonicalId);
    if (Object.prototype.hasOwnProperty.call(rawRepo, 'repoId')) {
      normalizedEntry.repoId = canonicalId;
    }
    if (Object.prototype.hasOwnProperty.call(rawRepo, 'repo_id')) {
      normalizedEntry.repo_id = canonicalId;
    }

    indexById.set(canonicalId, deduped.length);
    deduped.push(normalizedEntry);
    if (seenIds) {
      seenIds.add(canonicalId);
    }
  }

  return deduped;
}

/**
 * Merge multiple repository lists (e.g., from multiple queries or pagination pages)
 * into a single deduplicated array keyed by canonical repository ID.
 *
 * @param {...Array<object>} collections
 * @returns {Array<object>}
 */
function mergeRepositoryCollections(...collections) {
  const combined = [];
  for (const collection of collections) {
    if (Array.isArray(collection)) {
      combined.push(...collection);
    }
  }
  return deduplicateRepositories(combined, { preferFresher: true, skipInvalid: true });
}

/**
 * Merge cached and freshly fetched repositories so live fresher records update
 * stale cached ones without producing duplicates.
 *
 * @param {Array<object>} cachedRepos
 * @param {Array<object>} liveRepos
 * @returns {Array<object>}
 */
function mergeCachedAndLiveRepositories(cachedRepos = [], liveRepos = []) {
  const byId = new Map();
  const order = [];

  for (const cached of Array.isArray(cachedRepos) ? cachedRepos : []) {
    const canonicalId = normalizeRepoId(cached);
    if (!canonicalId) continue;
    if (!byId.has(canonicalId)) {
      byId.set(canonicalId, cached);
      order.push(canonicalId);
    } else {
      byId.set(canonicalId, mergeRepositoryRecord(byId.get(canonicalId), cached));
    }
  }

  for (const live of Array.isArray(liveRepos) ? liveRepos : []) {
    const canonicalId = normalizeRepoId(live);
    if (!canonicalId) continue;
    if (!byId.has(canonicalId)) {
      byId.set(canonicalId, live);
      order.push(canonicalId);
    } else {
      // Live data always overrides/freshens cached copy of the same repository
      byId.set(canonicalId, mergeRepositoryRecord(byId.get(canonicalId), {
        ...live,
        updatedAtExact: live.updatedAtExact || live.updated_at || new Date().toISOString()
      }));
    }
  }

  return order.map(id => byId.get(id));
}

/**
 * Execute multiple search queries in sequence/parallel and return a single
 * deduplicated collection of repositories with accurate unique count.
 *
 * @param {Function} searchFn - Async function accepting (queryOptions, token)
 * @param {Array<object>} querySpecs - Array of search parameter objects
 * @param {string|null} [token=null]
 * @returns {Promise<{ repositories: Array<object>, uniqueCount: number, results: Array<object> }>}
 */
async function searchRepositoriesAcrossQueries(searchFn, querySpecs = [], token = null) {
  if (typeof searchFn !== 'function' || !Array.isArray(querySpecs) || querySpecs.length === 0) {
    return { repositories: [], uniqueCount: 0, results: [] };
  }

  const results = await Promise.all(
    querySpecs.map(spec => searchFn(spec, token))
  );

  const merged = mergeRepositoryCollections(
    ...results.map(r => (r && Array.isArray(r.repositories) ? r.repositories : []))
  );

  return {
    repositories: merged,
    uniqueCount: merged.length,
    results
  };
}

/**
 * Hide redundant fork repositories when their real parent or source repository ID
 * is already present in the same repository collection, unless `includeForks` is true.
 * Never removes repositories by name similarity alone or drops forks missing lineage.
 *
 * @param {Array<object>} repos
 * @param {object} [options]
 * @param {boolean} [options.includeForks=false]
 * @returns {{ repos: Array<object>, hiddenForks: Array<object>, hiddenForkCount: number }}
 */
function collapseRedundantForks(repos, { includeForks = false } = {}) {
  const unique = deduplicateRepositories(Array.isArray(repos) ? repos : [], {
    preferFresher: true,
    skipInvalid: false
  });
  const presentIds = new Set(unique.map(r => normalizeRepoId(r)).filter(Boolean));

  const annotated = [];
  const redundantList = [];

  for (const r of unique) {
    const ownId = normalizeRepoId(r);
    const parentId = normalizeRepoId(r.parentRepoId !== undefined ? r.parentRepoId : r.parent_repo_id);
    const sourceId = normalizeRepoId(r.sourceRepoId !== undefined ? r.sourceRepoId : r.source_repo_id);
    const forkOf = r.isFork
      ? String(r.sourceFullName || r.source_full_name || r.parentFullName || r.parent_full_name || '').trim()
      : '';

    const isRedundantFork = Boolean(
      r.isFork && (
        (sourceId && sourceId !== ownId && presentIds.has(sourceId)) ||
        (parentId && parentId !== ownId && presentIds.has(parentId))
      )
    );

    const copy = forkOf ? { ...r, forkOf } : { ...r };
    annotated.push(copy);
    if (isRedundantFork) {
      redundantList.push(copy);
    }
  }

  const redundantSet = new Set(redundantList);
  const hiddenForks = includeForks ? [] : redundantList;
  return {
    repos: includeForks ? annotated : annotated.filter(r => !redundantSet.has(r)),
    hiddenForks,
    hiddenForkCount: hiddenForks.length
  };
}

module.exports = {
  normalizeRepoId,
  parseRepoTimestamp,
  getRepoFreshnessMs,
  mergeRepositoryRecord,
  deduplicateRepositories,
  mergeRepositoryCollections,
  mergeCachedAndLiveRepositories,
  searchRepositoriesAcrossQueries,
  collapseRedundantForks
};
