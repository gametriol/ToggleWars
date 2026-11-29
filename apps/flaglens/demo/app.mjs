/**
 * FlagLens Demo Application
 *
 * Demonstrates live feature flag evaluation against your self-hosted Flagsmith
 * instance. Open this file in VS Code with the FlagLens extension installed
 * and hover over any flag name string (e.g. "dark_mode", "new_checkout_flow")
 * to inspect its live status right inside your editor!
 *
 * Run:
 *   node demo/app.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../.env');

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv(rootEnvPath);

const API_URL = (process.env.FLAGSMITH_API_URL || 'http://localhost:8000/api/v1').replace(/\/+$/, '');
const ENV_KEY = process.env.FLAGSMITH_ENVIRONMENT_KEY || '';

if (!ENV_KEY) {
  console.error('Error: FLAGSMITH_ENVIRONMENT_KEY must be set in .env or environment.');
  process.exit(1);
}

const FEATURE_FLAGS = [
  'dark_mode',
  'new_checkout_flow',
  'ai_assistant_banner',
  'rate_limit_rpm',
  'maintenance_mode',
];

async function evaluateFlags() {
  const res = await fetch(`${API_URL}/flags/`, {
    headers: { 'X-Environment-Key': ENV_KEY },
  });
  if (!res.ok) {
    throw new Error(`Flagsmith /flags/ returned ${res.status}: ${await res.text()}`);
  }
  const flags = await res.json();
  const byName = new Map(flags.map((f) => [f.feature.name, f]));

  console.log(`\n[FlagLens Demo App] Evaluated ${flags.length} flags from ${API_URL}:\n`);
  for (const name of FEATURE_FLAGS) {
    const flag = byName.get(name);
    if (!flag) {
      console.log(`  - ${name}: (not found in this environment)`);
      continue;
    }
    const status = flag.enabled ? 'ENABLED ' : 'DISABLED';
    console.log(`  - ${name.padEnd(22)} [${status}] value=${JSON.stringify(flag.feature_state_value)}`);
  }

  const maintenance = byName.get('maintenance_mode');
  if (maintenance?.enabled) {
    console.log('\n  [!] Maintenance mode is ACTIVE — serving read-only banner.');
  } else {
    const checkout = byName.get('new_checkout_flow');
    console.log(
      `\n  Serving checkout version: ${checkout?.enabled ? checkout.feature_state_value : 'v1 (legacy)'}`
    );
  }
}

evaluateFlags().catch((err) => {
  console.error('Demo app failed:', err.message);
  process.exit(1);
});
