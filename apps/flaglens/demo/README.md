# FlagLens Demo Project

This directory contains a runnable demo application and a Flagsmith seed script so you can test **FlagLens** end-to-end against a self-hosted Flagsmith instance in under 2 minutes.

## 1. Seed Demo Project & Flags

Ensure Flagsmith is running (`docker compose up -d`) and `.env` has your `FLAGSMITH_API_TOKEN`:

```bash
node demo/seed-flagsmith.mjs
```

This creates:
- Project: **FlagLens Demo App**
- Environments: **Development**, **Staging**, **Production**
- 5 feature flags with realistic cross-environment differences:
  - `dark_mode`
  - `new_checkout_flow`
  - `ai_assistant_banner`
  - `rate_limit_rpm`
  - `maintenance_mode`

## 2. Run the Sample App

Copy the **Development** environment key printed by the seeder into `.env` as `FLAGSMITH_ENVIRONMENT_KEY`, then run:

```bash
node demo/app.mjs
```

Toggle flags from the FlagLens dashboard (`http://localhost:5173`) or CLI (`flaglens flags toggle new_checkout_flow`), then re-run `node demo/app.mjs` to see the live change.

## 3. Test VS Code Hover Integration

Open `demo/app.mjs` in VS Code with the FlagLens extension enabled and hover over any flag name string (`"dark_mode"`, `"new_checkout_flow"`, etc.) to see its live status and value inline.
