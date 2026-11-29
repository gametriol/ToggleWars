# ReleasePilot

An AI agent that turns a plain-language release request into real Flagsmith operations, with a human approval gate and a full audit trail.
Built for the Flagsmith Toggle Wars Hackathon, Track 2 (AI Agents and Feature Flags).

> "Roll out the new dashboard to 20% of users in staging, then tell me whether to increase it."

## How Flagsmith is the core
Every capability goes through the Flagsmith Admin API: projects, environments, flag creation, per-environment feature states,
percentage rollouts (multivariate allocation), and evaluation data. The dashboard inventory and pipeline are rendered from live Flagsmith reads, and
every executed change is **read back from Flagsmith** and compared to the target before it is reported as successful.

## Architecture
```
React/Vite/Tailwind  ──/api──►  Express + TypeScript  ──►  Flagsmith Admin API
 chat, pipeline, approvals        agent.ts  (Cohere tool-use loop)
 inventory, analytics, history    tools.ts  (8 tools, zod-validated)
                                  operations.ts (propose → approve → execute → verify)
                                  db.ts  (SQLite: audit_log, approvals)
```
**Rollouts** use a multivariate flag: control value `control` plus one option `treatment`. The rollout percentage is the treatment's allocation.

### Agent tools
| Tool | Type | Effect |
|---|---|---|
| `list_projects`, `list_environments`, `list_feature_flags` | read | Live Flagsmith reads |
| `get_experiment_results` | read | Flagsmith evaluation counts + current rollout, with stated limitations |
| `recommend_release_action` | recommendation | Re-fetches evidence server-side; with no data it downgrades to "hold: insufficient data". Never executes |
| `create_feature_flag`, `update_feature_flag`, `configure_rollout` | **propose only** | Validates, builds a before/after preview, queues an approval. Nothing changes in Flagsmith |

### Safety model
- **No write without approval.** Write tools cannot touch Flagsmith; only `POST /api/approvals/:id/approve` (a human click) executes.
- **Production needs a typed confirmation** of the environment name, enforced server-side. Environments are classified by `PRODUCTION_ENV_PATTERN`.
- **Validated twice**: at proposal and again at execution against fresh Flagsmith state (the audit log records the fresh "previous" value).
- **Honest results**: HTTP errors and read-back mismatches mark the action `failed`; the agent only ever sees `executed` results from the server.
- **Warnings** for non-standard percentages, skipping a stage, production ahead of staging, and enabling a disabled flag.
- **Idempotent approvals**: an approval is claimed atomically, so double-clicks cannot execute twice.
- **Secrets**: keys live only in `server/.env`, are never sent to the browser, and are redacted from logs, audit rows and model-visible tool output. Environment client keys are not returned by the API.
- **Audit**: every tool call, proposal, approval, rejection, execution (with previous/new value, timestamp, result) and recommendation is stored in SQLite and shown in *Execution history*. Recommendations are labelled separately from executed actions.

## Setup
Requires Node 20+.
1. In Flagsmith, create a project with a **Staging** and a **Production** environment, and an Organisation API key.
2. Copy `server/.env.example` to `server/.env` and fill in the keys.
3. Install and run (two terminals):
   ```
   cd server && npm install && npm run dev      # API on :8788
   cd web && npm install && npm run dev         # UI on http://localhost:5174
   ```
4. Tests: `cd server && npm test`.

## What is and is not verified
- **Verified here:** TypeScript compiles (server and web), the web bundle builds, and the safety pipeline passes tests (`server/src/safety.test.ts`) **against a local fake of the Flagsmith API**.
- **Not verified:** calls against real Flagsmith and real Cohere. The build sandbox had no network access to either. The endpoint shapes follow the Flagsmith Admin API as I know it and
  must be confirmed on first run. Check these in order, and fix `server/src/flagsmith.ts` / `operations.ts` if any differ:
  1. `GET /api/projects` returns your project.
  2. Creating a multivariate flag (`multivariate_options`, `initial_value`) succeeds.
  3. `PATCH /environments/{key}/featurestates/{id}/` accepts `multivariate_feature_state_values`.
  4. `GET /projects/{id}/features/{id}/evaluation-data/` returns `[{day, count}]`.

  Because of the read-back check, a wrong payload shows up as a `failed` action, not a false success.
- **Known limit:** no conversion, latency or error-rate metrics are connected, and Flagsmith's experiment statistics are not read. Recommendations are therefore labelled low-confidence
  (exposure volume only), or "hold" when there is no data. Connect a metrics source in `getExperimentResults` (`tools.ts`) to improve this.

## Project layout
`server/src/{config,db,flagsmith,operations,tools,agent,index}.ts`, `web/src/{App,api}.tsx`, `DEMO.md`.
