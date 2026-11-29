# FlagLens Demo Script

**For Flagsmith Toggle Wars Hackathon — Track 3**

This script walks through a complete demonstration of FlagLens, covering all core features. Estimated time: **20 minutes**.

---

## Part 1: Setup (5 minutes)

### 1.1 Start Flagsmith

```bash
docker compose up -d
```

Wait for containers to be healthy, then open http://localhost:8000.

### 1.2 Initial Flagsmith Configuration

1. Create an account on the Flagsmith welcome screen
2. Create organization: **"Demo Team"**
3. Create project: **"Demo App"**
4. Create three environments:
   - **Development** (auto-created)
   - **Staging** (create manually)
   - **Production** (create manually)
5. Create feature flags:
   - `dark_mode` — Enable in Development, disable in Production. Value: `true`
   - `new_checkout` — Disable everywhere. Value: `v2`
   - `beta_features` — Enable in Development and Staging. Value: `{"max_users": 50}`
   - `maintenance_mode` — Disable everywhere. No value.
6. Get API Token: Organisation Settings → API Keys → Create
7. Note environment keys for all three environments

### 1.3 Configure and Start FlagLens

```bash
cp .env.example .env
# Edit .env with your API token and Development environment key

cd backend && npm install && npm run dev &
cd frontend && npm install && npm run dev &
```

Open http://localhost:5173 — you should see the FlagLens dashboard.

---

## Part 2: Dashboard Demo (5 minutes)

### 2.1 Dashboard Overview

- Point out the **dark developer theme** — professional, clean interface
- Show the **stats cards**: total flags, enabled/disabled counts, environments
- Show the **connection status** indicator (green dot = connected to Flagsmith)
- Show the **recent activity** section with audit log entries

### 2.2 Feature Flags View

- Navigate to **Feature Flags** in the sidebar
- Show the **project selector** dropdown
- Show the **environment tabs** — click through Development, Staging, Production
- Point out the **feature flag table** with names, toggles, values, and types
- Use the **search bar** to filter flags by name

### 2.3 Live Flag Management

- **Toggle `dark_mode` OFF** by clicking the toggle switch in the table
- Open the Flagsmith dashboard (http://localhost:8000) in another tab — verify the flag is now disabled
- **Click on `new_checkout`** to open the detail panel
- In the detail panel, **enable the flag** and **change the value** to `v3`
- Click **Save Changes**
- Verify the update in the Flagsmith dashboard

### 2.4 Flag Detail Panel

- Click any flag row to open the slide-over panel
- Show: name (read-only), description, type, enabled toggle, editable value
- Show the timestamps (created/updated)
- Demonstrate the Save and Cancel buttons

---

## Part 3: Environment Comparison (3 minutes)

- Navigate to **Comparison** in the sidebar
- Select the project
- **Check** Development and Production environments
- Click **Compare Environments**
- Point out:
  - Green cells where flag values match
  - Amber cells where flag values differ
  - Each cell shows enabled/disabled badge and value
- Add Staging to the comparison (check a third environment)
- Show the three-way comparison

---

## Part 4: Audit Log (2 minutes)

- Navigate to **Audit Log** in the sidebar
- Show the timeline of changes
- Point out:
  - Timestamps for each change
  - Action descriptions (e.g., "Flag dark_mode was disabled")
  - Author information
  - Affected environment
- Note that the toggle we did in Part 2 appears here

---

## Part 5: CLI Demo (3 minutes)

Open a terminal:

```bash
cd cli && npm install && npm run build && npm link
```

### List flags

```bash
flaglens flags list --env <development_key>
```

Show the colored table output with flag names, status (green/red), values, and types.

### Toggle a flag

```bash
flaglens flags toggle dark_mode --env <development_key>
```

Verify the toggle in the dashboard.

### Compare environments

```bash
flaglens compare <dev_key> <prod_key>
```

Show the side-by-side comparison table.

### Health check

```bash
flaglens health
```

Show the connectivity status.

### JSON output

```bash
flaglens flags list --env <development_key> --json
```

Show the JSON output for scripting/automation.

---

## Part 6: VS Code Extension (2 minutes)

### Setup

```bash
cd vscode-extension && npm install && npm run compile
```

Open the `vscode-extension` folder in VS Code. Press F5 to launch the Extension Development Host.

### Configure

Set the VS Code settings:
- `flaglens.apiUrl`: `http://localhost:8000/api/v1`
- `flaglens.apiToken`: your token
- `flaglens.environmentKey`: your environment key

### Demo

1. Show the **FlagLens icon** in the Activity Bar
2. Click it to open the **Flag Explorer** tree view
3. Show flags with **green/red icons** indicating enabled/disabled status
4. **Right-click** a flag → Toggle Flag
5. Open a code file and type the string `"dark_mode"` — hover to see the flag status
6. Use Command Palette → `FlagLens: Show Flag Details` to open the webview

---

## Key Talking Points

1. **Self-hosted first**: Runs entirely against a local Flagsmith instance via Docker Compose — no cloud dependency
2. **Real API integration**: Every value shown comes from actual Flagsmith API calls, not mocks
3. **Developer workflow**: Dashboard + VS Code + CLI covers all developer touchpoints
4. **Live management**: Changes made in FlagLens are immediately reflected in Flagsmith and vice versa
5. **Environment comparison**: Critical for catching configuration drift between dev/staging/prod
6. **Audit trail**: Complete visibility into who changed what and when
7. **Easy to set up**: Clone, configure, start — works out of the box with Docker Compose
