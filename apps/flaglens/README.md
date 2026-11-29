# 🔍 FlagLens

**Developer Control Center for Self-Hosted Flagsmith**

*Built for the Flagsmith Toggle Wars Hackathon — Track 3: Build on Open Source Flagsmith*

---

## 🎯 What is FlagLens?

FlagLens is a unified developer productivity platform for managing feature flags on **self-hosted Flagsmith** instances. It provides a polished dark-themed developer dashboard, a VS Code extension, and a CLI tool — giving developers full control over their feature flag configurations across all environments.

Unlike tools that rely on Flagsmith Cloud, FlagLens is designed from the ground up for self-hosted Flagsmith, making it ideal for teams that need complete control over their infrastructure. Every flag value, every toggle, and every audit entry comes from real API calls to your running Flagsmith instance — there are no mocks.

## ✨ Features

| Feature | Description |
|---------|-------------|
| 🐳 **Self-Hosted Setup** | Docker Compose configuration to run Flagsmith locally with PostgreSQL |
| 🖥️ **Dark Developer Dashboard** | Polished React dashboard with real-time flag management |
| 🔄 **Live Flag Management** | Toggle and edit flags with instant API updates to your Flagsmith instance |
| 📊 **Environment Comparison** | Side-by-side diff of flags across Development, Staging, and Production |
| 📜 **Audit Trail** | Timeline view of all configuration changes from Flagsmith's audit log |
| 💻 **VS Code Extension** | Inspect and manage feature flags directly from your editor |
| ⌨️ **CLI Tool** | Quick flag operations from the terminal with colored table output |
| 🔌 **Real API Integration** | No mocks — all data sourced from your Flagsmith instance's REST API |

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                          FlagLens                               │
│                                                                 │
│  ┌────────────┐   ┌──────────────┐   ┌───────────────┐         │
│  │  Dashboard  │   │  VS Code Ext │   │   CLI Tool    │         │
│  │  (React +   │   │  (TypeScript)│   │  (Node.js)    │         │
│  │  Tailwind)  │   │              │   │               │         │
│  │  :5173      │   │              │   │               │         │
│  └──────┬──────┘   └──────┬───────┘   └───────┬───────┘         │
│         │                 │                   │                 │
│         │                 │   Direct API      │   Direct API    │
│         ▼                 ▼                   ▼                 │
│  ┌────────────────┐                                             │
│  │  Backend API   │──────────────────────────────────────┐      │
│  │  (Express +TS) │                                      │      │
│  │  :3001         │                                      │      │
│  └────────┬───────┘                                      │      │
│           │                                              │      │
│           ▼                                              │      │
│  ┌─────────────────────────────────────────────────┐     │      │
│  │          Self-Hosted Flagsmith (:8000)           │◄────┘      │
│  │                                                 │            │
│  │  ┌─────────────────┐    ┌──────────────────┐    │            │
│  │  │  Flagsmith API   │    │   PostgreSQL     │    │            │
│  │  │  (Django)        │◄──►│   Database       │    │            │
│  │  └─────────────────┘    └──────────────────┘    │            │
│  └─────────────────────────────────────────────────┘            │
└─────────────────────────────────────────────────────────────────┘
```

**Data flow:**
- The **Dashboard** communicates through the **Backend API** proxy server, which adds CORS support and aggregation endpoints (like environment comparison).
- The **VS Code Extension** and **CLI** talk directly to the Flagsmith REST API for lower latency.
- All components use Flagsmith's Management API (authenticated with an organization token) for administrative operations, and the Flags API (authenticated with an environment key) for reading flag states.

## 🚀 Quick Start

### Prerequisites

- **Docker** and **Docker Compose** (for running Flagsmith)
- **Node.js** >= 18 (for the backend, frontend, CLI)
- **npm** (comes with Node.js)

### Step 1: Clone the Repository

```bash
git clone <repository-url>
cd flaglens
```

### Step 2: Start Flagsmith

```bash
docker compose up -d
```

Wait 30–60 seconds for the services to initialize, then verify Flagsmith is running:

```bash
# Check the containers are up
docker compose ps
```

Open **http://localhost:8000** in your browser.

### Step 3: Configure Flagsmith

1. Open http://localhost:8000 — you'll see the "Welcome to Flagsmith" setup screen
2. Create your **account** (email, password)
3. Create an **organization** (e.g., "My Team")
4. Create a **project** (e.g., "Demo App")
5. Flagsmith auto-creates a "Development" environment
6. Create additional environments: **Staging** and **Production** (Project → Environments → Create)
7. Create feature flags for testing:
   - `dark_mode` (enabled, value: `true`)
   - `new_checkout` (disabled, value: `v2`)
   - `beta_features` (enabled, value: `{"max_users": 100}`)
   - `maintenance_mode` (disabled)
8. Get your **API Token**: Organisation Settings → API Keys → Create
9. Get **Environment Keys**: each environment → Settings → Keys

### Step 4: Configure FlagLens

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
FLAGSMITH_API_URL=http://localhost:8000/api/v1
FLAGSMITH_API_TOKEN=your_api_token_here
FLAGSMITH_ENVIRONMENT_KEY=your_development_env_key
PORT=3001
```

#### Optional: Seed the Demo Project Automatically

Instead of creating environments and flags manually, run the included seeder after creating your initial organisation and API key:

```bash
node demo/seed-flagsmith.mjs
```

This creates **FlagLens Demo App** with `Development`, `Staging`, and `Production` environments and 5 sample flags (`dark_mode`, `new_checkout_flow`, `ai_assistant_banner`, `rate_limit_rpm`, `maintenance_mode`). You can also test live flag evaluation with:

```bash
node demo/app.mjs
```

### Step 5: Start the Backend

```bash
cd backend
npm install
npm run dev
```

The backend API server will start on **http://localhost:3001**.

### Step 6: Start the Frontend

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

The dashboard will start on **http://localhost:5173**.

### Step 7: Open the Dashboard

Navigate to **http://localhost:5173** — you should see the FlagLens dark dashboard with your projects, environments, and feature flags loaded from Flagsmith.

## 📦 Project Structure

```
flaglens/
├── docker-compose.yml              # Self-hosted Flagsmith setup
├── .env.example                    # Environment configuration template
├── .gitignore                      # Git ignore rules
├── README.md                       # This file
├── CONTRIBUTING.md                 # Contributing guide
├── LICENSE                         # MIT License
│
├── backend/                        # Node.js API proxy server
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts                # Express server entry point
│       ├── config.ts               # Configuration from environment
│       ├── routes/
│       │   ├── organisations.ts    # GET /api/organisations
│       │   ├── projects.ts         # GET /api/projects
│       │   ├── environments.ts     # GET /api/environments
│       │   ├── features.ts         # GET /api/features/:projectId
│       │   ├── featureStates.ts    # GET/PUT/PATCH /api/feature-states/:envKey
│       │   ├── flags.ts            # GET /api/flags/:envKey
│       │   ├── audit.ts            # GET /api/audit-logs/:projectId
│       │   ├── compare.ts          # GET /api/compare
│       │   └── health.ts           # GET /api/health
│       ├── services/
│       │   └── flagsmith.ts        # Flagsmith API client wrapper
│       ├── middleware/
│       │   ├── cors.ts             # CORS configuration
│       │   └── error.ts            # Error handling
│       └── types/
│           └── index.ts            # TypeScript interfaces
│
├── frontend/                       # React dashboard
│   ├── package.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── index.html
│   └── src/
│       ├── main.tsx                # React entry point
│       ├── App.tsx                 # Router + Layout
│       ├── index.css               # Tailwind + dark theme
│       ├── types/flagsmith.ts      # TypeScript interfaces
│       ├── api/
│       │   ├── client.ts           # Axios instance
│       │   └── flagsmith.ts        # API functions
│       ├── hooks/                  # React Query hooks
│       ├── components/             # Reusable UI components
│       └── pages/                  # Page-level components
│
├── vscode-extension/               # VS Code extension
│   ├── package.json                # Extension manifest
│   ├── tsconfig.json
│   ├── README.md
│   └── src/
│       ├── extension.ts            # Activation + registration
│       ├── flagsmithClient.ts      # Flagsmith API client
│       ├── types.ts                # TypeScript interfaces
│       ├── providers/
│       │   ├── flagTreeProvider.ts  # Tree view data provider
│       │   └── flagHoverProvider.ts # Hover info provider
│       ├── commands/
│       │   ├── refreshFlags.ts     # Refresh command
│       │   ├── toggleFlag.ts       # Toggle command
│       │   └── showFlagDetail.ts   # Show detail command
│       └── views/
│           └── flagDetailPanel.ts  # Webview panel
│
├── cli/                            # CLI tool
│   ├── package.json
│   ├── tsconfig.json
│   ├── bin/flaglens.js             # Bin entry point
│   └── src/
│       ├── index.ts                # Commander program
│       ├── client.ts               # Flagsmith API client
│       ├── formatter.ts            # Table/JSON output
│       ├── types.ts                # TypeScript interfaces
│       └── commands/
│           ├── flags.ts            # Flag operations
│           ├── environments.ts     # List environments
│           ├── projects.ts         # List projects
│           ├── toggle.ts           # Toggle a flag
│           ├── compare.ts          # Compare environments
│           └── health.ts           # Health check
│
├── demo/                           # Demo project & Flagsmith seeder
│   ├── README.md
│   ├── seed-flagsmith.mjs          # Auto-seed demo project & flags
│   └── app.mjs                     # Sample app evaluating live flags
│
└── docs/
    ├── ARCHITECTURE.md             # Architecture document
    └── DEMO_SCRIPT.md              # Hackathon demo script
```

## 🔧 Configuration

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `FLAGSMITH_API_URL` | Flagsmith API base URL | `http://localhost:8000/api/v1` | Yes |
| `FLAGSMITH_API_TOKEN` | Organisation API token for management operations | — | Yes |
| `FLAGSMITH_ENVIRONMENT_KEY` | Default environment key for flag evaluation | — | Yes |
| `PORT` | Backend server port | `3001` | No |

## 🖥️ Dashboard Guide

The FlagLens dashboard is a dark-themed developer interface with four main views:

### Dashboard (Home)
- **Stats cards** showing total flags, enabled/disabled counts, and environment count
- **Recent activity** timeline from the audit log
- **Project and environment selectors** at the top

### Feature Flags
- **Project selector** → **Environment tabs** → **Feature flag table**
- **Search bar** to filter flags by name
- **Inline toggle switches** to enable/disable flags with one click
- Click any row to open the **Flag Detail Panel** for editing values
- Detail panel allows editing the enabled state and value, then saving to Flagsmith

### Environment Comparison
- Select a project, then check two or more environments
- Click **Compare** to see a side-by-side table
- **Green highlighting** for matching values, **amber highlighting** for differences
- Each cell shows the enabled/disabled status and configured value

### Audit Log
- Timeline view of all configuration changes
- Shows timestamp, description, author, and affected environment
- Automatically pulled from Flagsmith's audit API

## 💻 VS Code Extension

### Installation

```bash
cd vscode-extension
npm install
npm run compile
```

Then open the `vscode-extension` folder in VS Code and press **F5** to launch the Extension Development Host.

### Configuration

Open VS Code settings and configure:

| Setting | Description | Default |
|---------|-------------|---------|
| `flaglens.apiUrl` | Flagsmith API base URL | `http://localhost:8000/api/v1` |
| `flaglens.apiToken` | Organisation API token | — |
| `flaglens.environmentKey` | Environment key | — |

### Features

- **Flag Explorer** — Tree view in the Activity Bar showing all feature flags with enabled/disabled status icons
- **Toggle Flags** — Right-click a flag in the tree to toggle it
- **Hover Info** — Hover over a flag name string in your code to see its current status and value
- **Commands** — Use the Command Palette:
  - `FlagLens: Refresh Flags`
  - `FlagLens: Toggle Flag`
  - `FlagLens: Show Flag Details`

## ⌨️ CLI Reference

### Installation

```bash
cd cli
npm install
npm run build
npm link    # Makes 'flaglens' available globally
```

### Environment Variables

The CLI reads from environment variables or the `.env` file:

```bash
export FLAGSMITH_API_URL=http://localhost:8000/api/v1
export FLAGSMITH_API_TOKEN=your_token
export FLAGSMITH_ENVIRONMENT_KEY=your_env_key
```

### Commands

```bash
# List all flags in an environment
flaglens flags list --env <environment_key>

# Get details for a specific flag
flaglens flags get dark_mode --env <environment_key>

# Toggle a flag on/off
flaglens flags toggle dark_mode --env <environment_key>

# List all environments
flaglens envs list

# List all projects
flaglens projects list

# Compare two environments side by side
flaglens compare <env_key_1> <env_key_2>

# Check API connectivity
flaglens health

# Output as JSON instead of table
flaglens flags list --env <key> --json

# Override API URL and token via CLI flags
flaglens flags list --env <key> --api-url http://my-flagsmith:8000/api/v1 --token my_token
```

## 🧪 Testing Against Self-Hosted Instance

1. **Verify Flagsmith is running**: Open http://localhost:8000 and confirm the dashboard loads
2. **Verify backend connectivity**: `curl http://localhost:3001/api/health` should return `{"status":"healthy"}`
3. **Create a flag in Flagsmith**: Add a new feature flag in the Flagsmith dashboard
4. **Verify in FlagLens dashboard**: The new flag should appear in the feature flags table within 30 seconds (or on refresh)
5. **Toggle from FlagLens**: Click the toggle switch on the dashboard — verify the change reflects in the Flagsmith dashboard
6. **Check audit log**: The toggle action should appear in the audit log
7. **CLI check**: Run `flaglens flags list --env <key>` and confirm the updated status

## 📄 Backend API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Check Flagsmith API connectivity |
| `GET` | `/api/organisations` | List organisations |
| `GET` | `/api/projects` | List projects |
| `GET` | `/api/projects/:id` | Get project details |
| `GET` | `/api/environments` | List environments |
| `GET` | `/api/features/:projectId` | List features in a project |
| `GET` | `/api/flags/:envKey` | Get flag states for an environment |
| `GET` | `/api/feature-states/:envKey` | Get feature states for an environment |
| `PUT` | `/api/feature-states/:envKey/:id` | Update a feature state |
| `GET` | `/api/audit-logs/:projectId` | Get audit logs for a project |
| `GET` | `/api/compare?envKeys=k1,k2` | Compare flags across environments |

## 🛠️ Tech Stack

- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS
- **Backend**: Node.js + Express + TypeScript
- **API**: Flagsmith REST API (Management API + Flags API)
- **Infrastructure**: Docker Compose (Flagsmith + PostgreSQL)
- **Editor**: VS Code Extension API + TypeScript
- **CLI**: Commander.js + Chalk + cli-table3

## 🤝 Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines on setting up the development environment and submitting changes.

## 📜 License

MIT — see [LICENSE](LICENSE) for details.
