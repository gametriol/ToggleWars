/**
 * FlagLens Demo Seeder
 *
 * Seeds a self-hosted Flagsmith instance with a demo project ("FlagLens Demo App"),
 * Staging & Production environments, and 5 sample feature flags with differing
 * configurations across environments so you can immediately explore FlagLens
 * (dashboard, environment comparison, audit logs, CLI, and VS Code extension).
 *
 * Usage:
 *   node demo/seed-flagsmith.mjs
 *
 * Requires FLAGSMITH_API_URL and FLAGSMITH_API_TOKEN in .env or environment.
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
const RAW_TOKEN = (process.env.FLAGSMITH_API_TOKEN || '').trim();

if (!RAW_TOKEN) {
  console.error('Error: FLAGSMITH_API_TOKEN is required in .env or environment.');
  process.exit(1);
}

let authHeader = RAW_TOKEN.startsWith('Token ') || RAW_TOKEN.startsWith('Api-Key ')
  ? RAW_TOKEN
  : `Api-Key ${RAW_TOKEN}`;

async function api(method, endpoint, body) {
  const doFetch = (auth) =>
    fetch(`${API_URL}${endpoint}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: auth,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

  let res = await doFetch(authHeader);
  if (res.status === 401 && !RAW_TOKEN.startsWith('Token ') && !RAW_TOKEN.startsWith('Api-Key ')) {
    const alt = authHeader.startsWith('Api-Key ') ? `Token ${RAW_TOKEN}` : `Api-Key ${RAW_TOKEN}`;
    const retry = await doFetch(alt);
    if (retry.ok) {
      authHeader = alt;
      res = retry;
    }
  }

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${method} ${endpoint} failed (${res.status}): ${text}`);
  }
  return res.status === 204 ? null : res.json();
}

function unwrap(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

const DEMO_FLAGS = [
  {
    name: 'dark_mode',
    description: 'Enable the dark developer UI theme across client apps',
    initial_value: 'slate-dark',
    default_enabled: true,
    states: {
      Development: { enabled: true, value: 'slate-dark' },
      Staging: { enabled: true, value: 'slate-dark' },
      Production: { enabled: true, value: 'slate-dark' },
    },
  },
  {
    name: 'new_checkout_flow',
    description: 'Gradual rollout of the redesigned v2 checkout pipeline',
    initial_value: 'v1',
    default_enabled: false,
    states: {
      Development: { enabled: true, value: 'v2-beta' },
      Staging: { enabled: true, value: 'v2-rc1' },
      Production: { enabled: false, value: 'v1' },
    },
  },
  {
    name: 'ai_assistant_banner',
    description: 'Show contextual AI suggestions inside the workspace',
    initial_value: 'compact',
    default_enabled: false,
    states: {
      Development: { enabled: true, value: 'expanded' },
      Staging: { enabled: true, value: 'compact' },
      Production: { enabled: false, value: 'off' },
    },
  },
  {
    name: 'rate_limit_rpm',
    description: 'API requests per minute allowed per tenant',
    initial_value: '120',
    default_enabled: true,
    states: {
      Development: { enabled: true, value: '1000' },
      Staging: { enabled: true, value: '300' },
      Production: { enabled: true, value: '120' },
    },
  },
  {
    name: 'maintenance_mode',
    description: 'Emergency kill switch to put the application into read-only mode',
    initial_value: 'false',
    default_enabled: false,
    states: {
      Development: { enabled: false, value: 'false' },
      Staging: { enabled: false, value: 'false' },
      Production: { enabled: false, value: 'false' },
    },
  },
];

async function main() {
  console.log(`Connecting to Flagsmith at ${API_URL}...`);
  const orgs = unwrap(await api('GET', '/organisations/'));
  if (orgs.length === 0) {
    throw new Error('No organisations found. Create an initial user & organisation at http://localhost:8000 first.');
  }
  const org = orgs[0];
  console.log(`Using organisation: ${org.name} (id=${org.id})`);

  const projects = unwrap(await api('GET', '/projects/'));
  let project = projects.find((p) => p.name === 'FlagLens Demo App');
  if (!project) {
    project = await api('POST', '/projects/', {
      name: 'FlagLens Demo App',
      organisation: org.id,
    });
    console.log(`Created project: ${project.name} (id=${project.id})`);
  } else {
    console.log(`Found existing project: ${project.name} (id=${project.id})`);
  }

  const allEnvs = unwrap(await api('GET', '/environments/'));
  const projectEnvs = {};
  for (const env of allEnvs.filter((e) => e.project === project.id)) {
    projectEnvs[env.name] = env;
  }

  for (const envName of ['Development', 'Staging', 'Production']) {
    if (!projectEnvs[envName]) {
      const created = await api('POST', '/environments/', {
        name: envName,
        project: project.id,
      });
      projectEnvs[envName] = created;
      console.log(`Created environment: ${envName} (key=${created.api_key})`);
    } else {
      console.log(`Found environment: ${envName} (key=${projectEnvs[envName].api_key})`);
    }
  }

  const existingFeatures = unwrap(await api('GET', `/projects/${project.id}/features/`));
  const featureByName = new Map(existingFeatures.map((f) => [f.name, f]));

  for (const def of DEMO_FLAGS) {
    let feature = featureByName.get(def.name);
    if (!feature) {
      feature = await api('POST', `/projects/${project.id}/features/`, {
        name: def.name,
        description: def.description,
        initial_value: def.initial_value,
        default_enabled: def.default_enabled,
        type: 'STANDARD',
      });
      console.log(`Created feature flag: ${def.name}`);
    } else {
      console.log(`Feature flag already exists: ${def.name}`);
    }

    for (const [envName, targetState] of Object.entries(def.states)) {
      const env = projectEnvs[envName];
      if (!env) continue;
      const states = unwrap(await api('GET', `/environments/${env.api_key}/featurestates/`));
      const state = states.find((s) => {
        const fid = typeof s.feature === 'object' ? s.feature.id : s.feature;
        return fid === feature.id;
      });
      if (state) {
        await api('PATCH', `/environments/${env.api_key}/featurestates/${state.id}/`, {
          enabled: targetState.enabled,
          feature_state_value: targetState.value,
        });
      }
    }
  }

  console.log('\nDemo seed complete!');
  console.log('Environment keys:');
  for (const [name, env] of Object.entries(projectEnvs)) {
    console.log(`  ${name}: ${env.api_key}`);
  }
  console.log('\nTip: Set FLAGSMITH_ENVIRONMENT_KEY to the Development key in .env and run:');
  console.log('  node demo/app.mjs');
}

main().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
