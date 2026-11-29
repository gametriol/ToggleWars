# FlagLens — Flagsmith Feature Flag Inspector for VS Code

Inspect and manage [Flagsmith](https://flagsmith.com) feature flags directly from your VS Code editor.

## Features

- **Sidebar Flag Explorer** — Browse all feature flags in a dedicated tree view with color-coded status icons (🟢 enabled, 🔴 disabled).
- **Hover Info** — Hover over any string in your code that matches a flag name to see its current status, value, and metadata.
- **Toggle Flags** — Right-click any flag in the sidebar to toggle it on or off with a confirmation dialog.
- **Flag Detail Panel** — Open a rich webview panel with full flag details including type, description, value, and creation date.
- **Auto-Refresh** — Configuration changes automatically refresh the flag list.

## Commands

| Command | Description |
|---------|-------------|
| `FlagLens: Refresh Flags` | Reload all flags from the Flagsmith API |
| `FlagLens: Toggle Flag` | Toggle a flag's enabled state |
| `FlagLens: Show Flag Details` | Open the detail webview for a flag |

## Configuration

Add these settings to your VS Code `settings.json`:

```json
{
  "flaglens.apiUrl": "http://localhost:8000/api/v1",
  "flaglens.apiToken": "your-api-token",
  "flaglens.environmentKey": "your-environment-key"
}
```

| Setting | Default | Description |
|---------|---------|-------------|
| `flaglens.apiUrl` | `http://localhost:8000/api/v1` | Flagsmith API base URL |
| `flaglens.apiToken` | `""` | API token for management operations (toggle) |
| `flaglens.environmentKey` | `""` | Environment key for reading flags |

## API Authentication

- **Reading flags**: Uses the `X-Environment-Key` header with your environment key.
- **Management operations** (toggle): Uses the `Authorization: Token` header with your API token.

## Development

```bash
# Install dependencies
npm install

# Compile
npm run compile

# Watch for changes
npm run watch

# Package extension
npm run package
```

## Requirements

- VS Code 1.74.0 or later
- A running Flagsmith instance (self-hosted or cloud)
