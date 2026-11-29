# ToggleOps — End-to-End Feature Flag Lifecycle Suite

**ToggleOps** is a unified platform built on **Flagsmith** covering the entire feature flag lifecycle: **Experiment → AI Rollout → Self-Hosted Control → Automated Cleanup**.

---

## Track-by-Track Judge Guide

| Track | Module | Folder | What It Demonstrates |
| :--- | :--- | :--- | :--- |
| **Track 1: Test Something Real** | **ConversionLab** | [`apps/conversionlab`](apps/conversionlab) | Live multivariate `hero_variation` A/B test, `cta_click` conversion tracking, traffic generator, and real Flagsmith Experiment Results API |
| **Track 2: AI Agents & Flags** | **ReleasePilot** | [`apps/releasepilot`](apps/releasepilot) | Cohere Chat API v2 (`command-a-plus-05-2026`) release agent with proposal-only mutations, server-side human approval gates, and SQLite audit logging |
| **Track 3: Open Source Flagsmith** | **FlagLens** | [`apps/flaglens`](apps/flaglens) | Self-hosted Flagsmith (`docker-compose.yml` + Postgres), Dark Developer Dashboard, CLI tool, and VS Code Extension |
| **Track 4: Flagsmith Agent Skills** | **FlagDoctor** | [`skills/flagdoctor`](skills/flagdoctor) | Agent Skills spec-compliant `SKILL.md` using Flagsmith CLI v2+ and `jq` to audit stale flags and run approval-gated code cleanup |

---

## Architecture & Lifecycle Flow

1. **Test (`apps/conversionlab` — Ports `5173` / `8787`):** Runs a real multivariate experiment (`hero_variation`) via the Flagsmith SDK, records `cta_click` conversions, and surfaces live results.
2. **Rollout (`apps/releasepilot` — Ports `5174` / `8788`):** Natural-language AI agent that reads live Flagsmith flags and proposes rollouts/updates—strictly enforcing server-side human-in-the-loop approval before mutating Flagsmith.
3. **Self-Host & Inspect (`apps/flaglens` — Ports `8000` / `8789` / `5175`):** Runs open-source Flagsmith locally via Docker Compose and provides a developer dashboard, CLI, and VS Code extension for multi-environment inspection and toggling.
4. **Clean Up (`skills/flagdoctor`):** Reusable Agent Skill (`SKILL.md` + scripts) that audits Flagsmith flags against codebase references and guides safe, approval-gated removal of obsolete flags.

---

## Quick Start

Each module is self-contained with its own `.env.example` and setup instructions:

* **Track 1 (ConversionLab):** [`apps/conversionlab/README.md`](apps/conversionlab/README.md)
* **Track 2 (ReleasePilot):** [`apps/releasepilot/README.md`](apps/releasepilot/README.md)
* **Track 3 (FlagLens):** [`apps/flaglens/README.md`](apps/flaglens/README.md) (`docker compose up -d` for local Flagsmith)
* **Track 4 (FlagDoctor):** [`skills/flagdoctor/SKILL.md`](skills/flagdoctor/SKILL.md)

---

## Security & Credentials

* No API keys, tokens, or `.env` files are committed to this repository.
* Every module includes a clean `.env.example` template for local configuration.
