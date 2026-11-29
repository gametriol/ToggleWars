# ReleasePilot

ReleasePilot is an evidence-first review console for feature-flag lifecycle
decisions. It brings the original FlagDoctor safety model into a local full-stack
web application: inventory flags across environments, classify risk, record
human approvals, and retain an audit trail.

## Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS 4
- **Backend:** Node.js, Express 5, TypeScript
- **Flagsmith:** Server-side Admin API requests using native `fetch`
- **Persistence:** SQLite via `better-sqlite3`
- **Validation and tests:** Zod, TypeScript, Node's test runner

Cohere is not currently used: the audit and classification workflow is
deterministic and evidence-based, so an AI dependency would not improve the
safety-critical decision. No Cohere SDK is installed.

## Run locally

Requirements: Node.js 22.12+ and npm.

```powershell
npm.cmd install
npm.cmd run dev
```

Open <http://127.0.0.1:5173>. Fixture mode works without credentials and clearly
labels its demo data. The API persists audit runs and approval events in
`.releasepilot/releasepilot.sqlite`.

### Connect a Flagsmith project

Copy `.env.example` to `.env`, then set the server-side Flagsmith Admin API key,
project ID, and source mode:

```dotenv
RELEASEPILOT_SOURCE=flagsmith
FLAGSMITH_API_KEY=your-server-side-admin-key
FLAGSMITH_PROJECT_ID=your-project-id
```

Do not put the Admin API key in frontend code or commit `.env`. The integration
is read-only. Source references are not inferred from a Flagsmith project; in
live mode, candidates without supplied code evidence remain in human review.
ReleasePilot does not edit repositories, create pull requests, delete flags, or
send archive requests.

### Commands

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
npm.cmd start
```

`npm.cmd start` serves the production frontend and API together on
`127.0.0.1:3001`. Set `PORT` to change the port and `HOST` to change the bind
address.

## Deploy to Render

The included [render.yaml](./render.yaml) creates a single Node web service.
Render builds the TypeScript API and Vite frontend, then Express serves both
from the same service. The health check uses `/api/health`; Render supplies
`PORT` automatically, and the Blueprint binds the server to `0.0.0.0`.

To use your own Flagsmith project, change `RELEASEPILOT_SOURCE` to `flagsmith`
in the Render service's Environment settings and add `FLAGSMITH_API_KEY` and
`FLAGSMITH_PROJECT_ID` there. Keep secrets in Render's environment settings,
not in the repository. For local overrides, copy `.env.example` to `.env` and
edit the values; `.env` is ignored by git.

The default SQLite database is stored on the service filesystem, which Render's
free web services do not persist across redeploys. To retain audit history,
attach a persistent disk and set `RELEASEPILOT_DB_PATH` to a file on its mount
path.

## Safety workflow

Flags are classified as `OBSOLETE_FULL_ROLLOUT`, `OBSOLETE_RETIRED`,
`PROTECTED_KILL_SWITCH`, `ACTIVE_IN_FLIGHT`, or `NEEDS_HUMAN_REVIEW`. Divergent
environment states, overrides, multivariate flags, recent changes, missing
environment evidence, dynamic references, and zero code references are never
automatically treated as obsolete. Disabled state alone is not evidence that a
flag can be removed.

Approvals are bound to the latest audit snapshot. A new audit invalidates prior
approvals for further actions. Code-cleanup approval is candidate-specific;
PR-ready approval requires code approval for every candidate; archive approval
requires both earlier gates. The app records these decisions only—it performs
none of the approved external actions.

ReleasePilot retains the original FlagDoctor safety model and approval
checkpoints as its application workflow.
