# ConversionLab: landing-page A/B testing on Flagsmith Experimentation
Toggle Wars Hackathon · Track 1: Test Something Real

A landing page serves two hero variations from a **real Flagsmith multivariate flag**. Each visitor is identified, **exposures** and **`cta_click` conversions** are sent with the official SDKs, and the dashboard shows local counts plus the **results (win probability, delta, credible interval) computed by Flagsmith**.

| | Variation A (`control`) | Variation B (`benefit`) |
|---|---|---|
| Headline | Landing Page A/B Testing Platform | Turn More Visitors Into Customers, Without Guessing |
| CTA | Sign Up | Start Winning Free |

Flag `hero_variation` · metric event `cta_click` (case-sensitive) · 50/50 rollout.

## Stack
React + Vite + Tailwind v4 · Express · `@flagsmith/flagsmith` ^12.4 (browser) · `@flagsmith/nodejs` ^9.1 (traffic generator) · local JSON file (`data/`) for the dashboard mirror. No database needed.

## Prerequisites
1. Node 20+, `jq`, and the **Flagsmith CLI v2+** (`curl -fsSL https://get.flagsmith.com | sh`, or `npm i -g @flagsmith/cli`).
2. A Flagsmith project + environment **with a connected warehouse** (events are rejected without one): https://docs.flagsmith.com/experimentation/connect-a-warehouse
3. Credentials: the environment's **client-side key** (public), its **server-side key** (secret), and CLI auth (`flagsmith login`, or `FLAGSMITH_API_KEY` = master API key if no OS keychain).

## Setup
```bash
npm install
cp .env.example .env     # fill VITE_FLAGSMITH_ENVIRONMENT_KEY, FLAGSMITH_SERVER_KEY, FLAGSMITH_ENVIRONMENT_KEY (= the client-side key)

flagsmith login
flagsmith init --project <project> --environment <client-side env key>   # writes flagsmith.json (git-ignored)

ENV_KEY=<client-side env key> scripts/setup-experiment.sh      # flag + keyed variation + metric + experiment (not started)
# put the printed FLAGSMITH_EXPERIMENT_ID in .env
npm run dev                                                    # http://localhost:5173
```
The script aborts with the raw CLI error if any step fails, or if it cannot read an id from a response. It never guesses.

## Demo, start to finish
1. Open `http://localhost:5173`. The page loads, **identifies** the visitor, and calls `getExperimentFlag('hero_variation')`, which records the exposure.
2. **Start the experiment** (this locks the flag; do it after the app is instrumented):
   `ENV_KEY=<key> scripts/setup-experiment.sh start <experiment id>`
3. Reload the page, click the CTA (records `cta_click`), use "simulate a new visitor" a few times.
4. Open `#/dashboard`, set 300 users, click **Generate traffic**. Each simulated user gets a unique identity; the generator calls `getExperimentFlag` and sends `cta_click` (simulated click rates: A 8%, B 13%, configurable via `SIM_RATE_*`). These rates are *inputs to the simulation*; Flagsmith computes the results.
5. Wait about a minute (events are batched), then **Refresh results** (allowed once per 5 min). Compare with the Exposures panel on the experiment page: `<dashboard>/project/<id>/environment/<key>/experiments/<experiment id>`.
6. Flagsmith shows "Collecting data" until a variation has 50+ identities and 5+ conversions. When a variation hits 95% win probability, end the experiment from the Flagsmith UI to roll out the winner.

## How it maps to the official guide
- Keyed variation (`--key benefit`), metric `occurrence` / event `cta_click`, experiment with 50% allocation: guide steps 4–6.
- `identify` before `getExperimentFlag`; `trackEvent` on CTA click; `flushEvents` on click and `pagehide`; Node generator calls `close()` to flush.
- Dashboard results come from `GET …/experiments/<id>/results/` via the CLI's credentials (no admin key is stored in this app).

## Status: what has and hasn't been verified
Verified locally: build, SDK method availability, local counting rules, error paths, setup script syntax and fail-loud behaviour.
The dashboard consumes the live results response, rendering the first metric's control/benefit rates, lift, and win probability as scorecards when available; the complete response remains available under **View raw Flagsmith API payload**. Refresh rate limits are shown as a concise retry status. Setup and event-delivery behavior still depends on the configured Flagsmith project and warehouse. The setup script reads `.id` and `.multivariate_options[0].id` from `feature get --json` and aborts if absent.

## Troubleshooting
No exposures: warehouse not connected, variation without a key, user not identified first, or events not flushed. No conversions: event name mismatch (`cta_click`) or a different identity than the exposure.
