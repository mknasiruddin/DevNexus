# DevNexus

DevNexus is an open-source contribution portal that bridges the gap between developers and impactful community projects. It streamlines issue discovery, simplifies onboarding for first-time contributors, synchronizes real GitHub activity, and turns open-source participation into a structured, measurable journey.

---

## Core Features

- **Authentication & Onboarding:** Local username/email sign-up and login (`bcryptjs` password hashing), GitHub OAuth 2.0 integration, database-backed HTTP-only sessions, login rate limiting, and developer skill/experience onboarding (`/auth`, `/login`, `/signup`, `/onboarding`, `/profile`).
- **Project & Issue Discovery:** Search public repositories and open issues via the official GitHub REST API v3, filter by language/labels, compute skill-based compatibility and repository health scores, bookmark issues, and cache API responses safely (`/projects`, `/dashboard`).
- **GitHub Activity Synchronization:** Syncs authenticated developer profiles, repositories, commits, pull requests, issues, branches, and releases with encrypted OAuth tokens at rest, per-user private repository isolation, rate-limit backoff, and background sync scheduling.
- **Contribution Readiness & Learning:** Deterministic rule-based Contribution Readiness Score, Repository Health Score, and an interactive 14-stage First Contribution Roadmap (`/guide`, `/roadmap`).
- **Gamification, Analytics & Portfolio:** 16-node Skill Tree across 4 tracks (`/skill-tree`), Contribution Streaks with freeze shields (`/streak`), 10 Achievement Badges (`/badges`), Community Contributor Leaderboard (`/leaderboard`), Developer Productivity Analytics (`/analytics`), and public Developer Portfolio (`/portfolio`).
- **Admin Dashboard:** Role-protected management panel for user accounts, bookmark statistics, and audit activity logs (`/admin`).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Runtime** | Node.js (`v22.5+` for native `node:sqlite`, CommonJS) |
| **Web Framework** | Express `^5.2.1` |
| **Templating & UI** | EJS `^6.0.1`, modular CSS, and vanilla client-side JavaScript |
| **Primary Database** | SQLite via Node.js native `node:sqlite` (`DatabaseSync`, WAL mode, foreign keys) stored in `data/devnexus.sqlite` |
| **Optional Secondary Models** | Mongoose schema hooks in `models/User.js` and `models/Contributor.js` (optional sync when `mongoose` and `MONGODB_URI` are present) |
| **Security & Auth** | `bcryptjs` `^3.0.3`, Node `node:crypto`, GitHub OAuth 2.0, custom database-backed session middleware |
| **Configuration & APIs** | `dotenv` `^18.0.10`, GitHub REST API v3 (`fetch`) |

---

## Project File & Folder Structure

```text
DevNexus/
├── app.js                          # Express app entry point, middleware, route mounts, server bootstrap
├── package.json                    # Project metadata, npm scripts, and dependencies
├── package-lock.json               # Locked dependency tree
├── .env.example                    # Environment variable template
├── .gitignore                      # Git ignore rules (.env, SQLite files, node_modules, etc.)
├── cleanup-test-data.js            # Utility to remove synthetic leaderboard test records
├── README.md                       # Project documentation
│
├── data/
│   └── devnexus.sqlite             # SQLite database file (created/updated automatically at runtime)
│
├── db/
│   └── database.js                 # SQLite schema initialization, migrations, queries, and session/cache helpers
│
├── models/
│   ├── Contributor.js              # Optional Mongoose Contributor schema for leaderboard sync
│   └── User.js                     # Optional Mongoose User schema for profile sync
│
├── routes/
│   ├── adminRoutes.js              # Admin dashboard, user status/role actions, and activity logs (/admin)
│   ├── analyticsRoutes.js          # Developer productivity & activity analytics (/analytics, /api/analytics)
│   ├── authRoutes.js               # Login, signup, GitHub OAuth, onboarding, and profile updates (/auth)
│   ├── badgeRoutes.js              # Achievement badges views & APIs (/badges, /api/badges)
│   ├── contentRoutes.js            # Guide, roadmap, leaderboard, and community informational pages
│   ├── dashboardRoutes.js          # Authenticated developer dashboard, bookmarks, and GitHub sync APIs
│   ├── portfolioRoutes.js          # Public & authenticated developer portfolio (/portfolio, /api/portfolio)
│   ├── projectRoutes.js            # Repository discovery & health evaluation (/projects)
│   ├── skillTreeRoutes.js          # Interactive skill tree views & node claiming (/skill-tree, /api/skill-tree)
│   └── streakRoutes.js             # Contribution streak tracking & freeze usage (/streak, /api/streak)
│
├── services/
│   ├── analyticsService.js         # Productivity reports, leaderboard aggregation, and daily activity metrics
│   ├── authService.js              # Session middleware, security headers, rate limiter, and RBAC guards
│   ├── badgeService.js             # Achievement badge evaluation and unlocking logic
│   ├── githubService.js            # GitHub REST API v3 client, OAuth helper, caching, and compatibility scoring
│   ├── githubSyncService.js        # Per-user GitHub account sync, token encryption, and background scheduler
│   ├── portfolioService.js         # Aggregated portfolio builder and settings management
│   ├── readinessHelper.js          # User readiness snapshot builder across roadmap, skills, and GitHub data
│   ├── repoStatsService.js         # Aggregated synced repository counts and statistics
│   ├── saanviModulesService.js     # Contribution Readiness, Repository Health, and 14-stage Roadmap logic
│   ├── scoringService.js           # Centralized contribution scoring rules and environment/DB overrides
│   ├── skillTreeService.js         # 16-node skill tree graph, XP calculation, and node claim validation
│   ├── streakService.js            # Streak state calculation, verified activity pings, and freeze shields
│   └── techCatalog.js              # Canonical tech stack categories, aliases, and chip metadata
│
├── views/
│   ├── landing.ejs                 # Public landing page with live/hero preview
│   ├── login.ejs                   # Sign in / sign up / password assistance view
│   ├── onboarding.ejs              # Skill selection, experience level, and profile setup
│   ├── dashboard.ejs               # Main developer dashboard
│   ├── projects.ejs                # Open-source repository & issue explorer
│   ├── portfolio.ejs               # Developer portfolio view
│   ├── skill-tree.ejs              # Interactive skill tree view
│   ├── streak.ejs                  # Contribution streak calendar and milestones
│   ├── badges.ejs                  # Achievement badges gallery
│   ├── analytics.ejs               # Productivity & activity analytics charts
│   ├── leaderboard.ejs             # Community contributor leaderboard
│   ├── guide.ejs                   # First contribution guide and interactive roadmap
│   ├── info.ejs                    # Shared informational content pages
│   ├── github-setup.ejs            # GitHub OAuth / connection guidance page
│   ├── admin.ejs                   # Administrator management dashboard
│   ├── admin-forbidden.ejs         # 403 Unauthorized page for non-admin users
│   ├── error.ejs                   # 404 / 500 error template
│   └── partials/
│       ├── dashboard-nav.ejs       # Shared authenticated navigation header
│       ├── footer.ejs              # Shared site footer
│       ├── sparkles-bg.ejs         # Background visual particle markup
│       └── theme-script.ejs        # Client-side theme initialization script
│
├── public/
│   ├── css/
│   │   ├── admin.css               # Admin dashboard styles
│   │   ├── badges.css              # Achievement badges styles
│   │   ├── dashboard.css           # Dashboard layout styles
│   │   ├── design-system.css       # Core design tokens, typography, and theme variables
│   │   ├── landing-wow-bg.css      # Landing page background animations
│   │   ├── leaderboard.css         # Leaderboard styles
│   │   ├── portfolio.css           # Portfolio styles
│   │   ├── projects.css            # Project discovery styles
│   │   ├── skill-tree.css          # Skill tree graph styles
│   │   ├── sparkles.css            # Sparkle particle effect styles
│   │   └── streak.css              # Contribution streak styles
│   └── js/
│       ├── admin.js                # Admin panel client interactions
│       ├── analytics-charts.js     # Client-side chart rendering helpers
│       ├── analytics.js            # Analytics dashboard interactions
│       ├── dashboard.js            # Dashboard search, bookmarking, and sync triggers
│       ├── landing-wow-bg.js       # Landing page hero background script
│       ├── portfolio.js            # Portfolio customization interactions
│       ├── skill-tree.js           # Interactive skill tree client script
│       └── sparkles.js             # Sparkle background animation script
│
└── scripts/
    ├── setup-admin.js              # CLI utility to create or rotate admin credentials
    ├── run_all_tests.js            # Master test runner executing core suites + extended audit checks
    ├── test_admin_security.js      # Admin RBAC and security checks
    ├── test_auth.js                # Local authentication and session flow tests
    ├── test_github_oauth.js        # GitHub OAuth flow and CSRF state tests
    ├── test_github_sync.js         # GitHub activity sync and token isolation tests
    ├── test_leaderboard.js         # Leaderboard scoring and ranking tests
    ├── test_member3_badges.js      # Achievement badge evaluation and persistence tests
    ├── test_member3_streaks.js     # Streak logic, freeze shield, and endpoint tests
    ├── test_navigation.js          # Content and navigation route tests
    ├── test_projects.js            # Project discovery route tests
    ├── test_rate_limit_sync.js     # GitHub API rate-limit and cache locking tests
    ├── test_saanvi_modules.js      # Readiness score, repo health, and roadmap tests
    └── test_signup.js              # Sign up validation, onboarding, and DB failure tests
```

---

## Prerequisites

- **Node.js `v22.5.0` or higher** (required for the built-in `node:sqlite` module; verified on `v22.14.0`).
- **npm** (bundled with Node.js).

---

## Setup & Execution Steps

### 1. Clone and Install Dependencies

```bash
git clone <your-repository-url>
cd DevNexus
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```powershell
Copy-Item .env.example .env
```

Key variables in `.env`:

```env
PORT=3000
NODE_ENV=development

SESSION_SECRET=replace_with_a_strong_random_secret

# Optional: GitHub OAuth & higher GitHub API rate limits
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
GITHUB_CALLBACK_URL=http://localhost:3000/auth/github/callback
GITHUB_TOKEN=

# Optional: Used by scripts/setup-admin.js when creating an admin account
INITIAL_ADMIN_USERNAME=your_admin_username
INITIAL_ADMIN_EMAIL=your_admin_email
INITIAL_ADMIN_PASSWORD=your_secure_admin_password
```

### 3. (Optional) Create an Administrator Account

If you need an admin account for `/admin`, run:

```bash
node scripts/setup-admin.js <username> <email> <password>
```

*(If arguments are omitted, it uses `INITIAL_ADMIN_USERNAME`, `INITIAL_ADMIN_EMAIL`, and `INITIAL_ADMIN_PASSWORD` from `.env`.)*

### 4. Run the Application

**Standard mode:**

```bash
npm start
```

**Development mode (auto-restarts on file changes via `node --watch`):**

```bash
npm run dev
```

Once running, open:

```text
http://localhost:3000
```

The SQLite database (`data/devnexus.sqlite`) and all tables are created automatically on startup.

---

## Verification & Utility Commands

```bash
# Run the full test suite (runs 10 test suites + extended QA audit assertions)
npm test

# Run individual feature suites
npm run test:modules      # Contribution Readiness, Repo Health & Roadmap
npm run test:sync         # GitHub Activity Sync & isolation
npm run test:ratelimit    # Rate-limit resilience & cache locking
node scripts/test_signup.js

# Clean up synthetic leaderboard test data (if needed)
node cleanup-test-data.js
```
