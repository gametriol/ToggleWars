# FlagLens Architecture

## System Overview

FlagLens is a multi-component developer platform that provides a unified interface for managing feature flags on self-hosted Flagsmith instances. The system consists of five main components that communicate through REST APIs.

## Component Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                                                                     │
│   Developer Workstation                                             │
│                                                                     │
│   ┌─────────────────┐   ┌────────────────┐   ┌──────────────┐      │
│   │   FlagLens       │   │   VS Code      │   │   FlagLens   │      │
│   │   Dashboard      │   │   Extension    │   │   CLI        │      │
│   │   (React SPA)    │   │                │   │              │      │
│   │   Port 5173      │   │   flaglens     │   │   flaglens   │      │
│   └────────┬─────────┘   └───────┬────────┘   └──────┬───────┘      │
│            │                     │                    │              │
│            │ HTTP                │ HTTP               │ HTTP         │
│            ▼                     │                    │              │
│   ┌────────────────────┐         │                    │              │
│   │   Backend API      │         │                    │              │
│   │   (Express + TS)   │         │                    │              │
│   │   Port 3001        │         │                    │              │
│   │                    │         │                    │              │
│   │   • CORS proxy     │         │                    │              │
│   │   • Aggregation    │         │                    │              │
│   │   • Comparison     │         │                    │              │
│   └────────┬───────────┘         │                    │              │
│            │                     │                    │              │
│            ▼                     ▼                    ▼              │
│   ┌────────────────────────────────────────────────────────────┐     │
│   │                                                            │     │
│   │          Flagsmith Self-Hosted (Docker Compose)            │     │
│   │          Port 8000                                         │     │
│   │                                                            │     │
│   │   ┌────────────────────┐    ┌─────────────────────┐        │     │
│   │   │   Flagsmith API     │    │   PostgreSQL 15      │        │     │
│   │   │   (Django + DRF)    │◄──►│   Port 5432          │        │     │
│   │   │                     │    │                       │        │     │
│   │   │   Management API    │    │   Volume: pgdata      │        │     │
│   │   │   Flags API         │    └─────────────────────┘        │     │
│   │   └────────────────────┘                                   │     │
│   └────────────────────────────────────────────────────────────┘     │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

## API Communication Patterns

### Authentication

Flagsmith exposes two distinct API interfaces with different authentication:

| API | Header | Token Type | Use Case |
|-----|--------|------------|----------|
| **Management API** | `Authorization: Token <token>` | Organisation API Token (secret) | CRUD on projects, environments, features, audit logs |
| **Flags API** | `X-Environment-Key: <key>` | Environment Key (public) | Evaluate flags for an environment |

### Backend API Proxy

The backend serves as a proxy between the frontend dashboard and Flagsmith:

```
Frontend ──► Backend ──► Flagsmith API
                │
                ├── Adds CORS headers
                ├── Aggregates multi-env comparison data
                ├── Provides health check endpoint
                └── Centralizes API token management
```

The backend reads credentials from environment variables, so the frontend never handles API tokens directly.

### Direct API Access (Extension + CLI)

The VS Code extension and CLI tool communicate directly with Flagsmith's REST API for lower latency and simpler deployment:

```
VS Code Extension ──► Flagsmith API (configured via VS Code settings)
CLI Tool           ──► Flagsmith API (configured via env vars / CLI flags)
```

## Data Flow

### Reading Flags

```
1. User opens FlagLens dashboard
2. Frontend calls GET /api/feature-states/:envKey on backend
3. Backend calls GET /api/v1/environments/:envKey/featurestates/ on Flagsmith
4. Flagsmith returns paginated feature states
5. Backend forwards results to frontend
6. Frontend renders in FeatureTable component
7. Auto-refresh every 30 seconds via React Query
```

### Toggling a Flag

```
1. User clicks toggle switch in dashboard
2. Frontend calls PUT /api/feature-states/:envKey/:id on backend
3. Backend calls PUT /api/v1/environments/:envKey/featurestates/:id/ on Flagsmith
4. Flagsmith updates the feature state and records audit log
5. Backend returns updated feature state
6. Frontend invalidates React Query cache → table refreshes
7. Audit log updates on next fetch
```

### Environment Comparison

```
1. User selects 2+ environments and clicks Compare
2. Frontend calls GET /api/compare?envKeys=key1,key2,key3
3. Backend fetches flags from each environment in parallel
4. Backend normalizes and merges results by feature name
5. Returns comparison array with per-environment status/values
6. Frontend renders EnvironmentComparison component with diff highlighting
```

## Technology Choices

| Component | Technology | Rationale |
|-----------|-----------|-----------|
| Frontend | React 18 + TypeScript | Type safety, component model, ecosystem |
| Styling | Tailwind CSS | Utility-first, dark theme, rapid iteration |
| Data fetching | @tanstack/react-query | Caching, auto-refresh, mutation handling |
| Routing | react-router-dom v6 | Standard React routing |
| Backend | Express + TypeScript | Lightweight, familiar, easy to extend |
| HTTP client | Axios | Interceptors, error handling, TypeScript support |
| VS Code Extension | VS Code Extension API | Native editor integration |
| CLI | Commander.js + Chalk | Declarative command definition, colored output |
| Infrastructure | Docker Compose | Single-command setup for Flagsmith + PostgreSQL |
| Database | PostgreSQL 15 | Required by Flagsmith; managed via Docker volume |

## Security Considerations

- The **organisation API token** is stored in `.env` (server-side only) and never exposed to the browser
- The backend acts as a credential proxy — the frontend makes unauthenticated requests to the backend
- The VS Code extension and CLI store credentials in user settings / environment variables
- `.env` is listed in `.gitignore` to prevent accidental commits
- All communication is HTTP (localhost); for production deployment, use HTTPS
