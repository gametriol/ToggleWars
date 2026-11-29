import express from 'express';
import cors from 'cors';
import { config, isProductionName, redact } from './config.js';
import { listAudit } from './db.js';
import { chat } from './agent.js';
import { flagsmith, rolloutOf } from './flagsmith.js';
import { approveAndExecute, listApprovals, reject, resolveEnv, ValidationError } from './operations.js';
import { getExperimentResults } from './tools.js';

const app = express();
app.use(
  cors({
    origin: [
      /^http:\/\/localhost:\d+$/,
      'https://releasepilotweb.onrender.com',
    ],
  })
);
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => res.json({ flagsmithConfigured: !!config.flagsmithKey, cohereConfigured: !!config.cohereKey, flagsmithApi: config.flagsmithApi, model: config.model }));
app.get('/api/projects', async (_q, res) => res.json((await flagsmith.listProjects()).map((p) => ({ id: p.id, name: p.name }))));
app.get('/api/projects/:pid/environments', async (req, res) =>
  res.json((await flagsmith.listEnvironments(+req.params.pid)).map((e) => ({ id: e.id, name: e.name, is_production: isProductionName(e.name) }))));

// Inventory: every flag in one environment with live state from Flagsmith.
app.get('/api/projects/:pid/environments/:eid/flags', async (req, res) => {
  const env = await resolveEnv(+req.params.pid, +req.params.eid);
  const [features, states] = await Promise.all([flagsmith.listFeatures(+req.params.pid), flagsmith.listFeatureStates(env.api_key)]);
  res.json(features.map((f) => {
    const s = states.find((x) => x.feature === f.id);
    return { name: f.name, type: f.type, description: f.description, enabled: s?.enabled ?? null, value: s?.feature_state_value ?? null, rollout_percentage: s ? rolloutOf(s) : null };
  }));
});
app.get('/api/projects/:pid/environments/:eid/experiments/:feature', async (req, res) =>
  res.json(await getExperimentResults(+req.params.pid, +req.params.eid, req.params.feature)));

app.post('/api/chat', async (req, res) => {
  const { conversationId, message } = req.body ?? {};
  if (typeof message !== 'string' || !message.trim() || typeof conversationId !== 'string') return void res.status(400).json({ error: 'conversationId and message are required.' });
  res.json(await chat(conversationId, message.slice(0, 4000)));
});

app.get('/api/approvals', (req, res) => res.json(listApprovals(req.query.status as string | undefined)));
app.post('/api/approvals/:id/approve', async (req, res) => res.json(await approveAndExecute(req.params.id, req.body?.confirmEnvironment)));
app.post('/api/approvals/:id/reject', (req, res) => { reject(req.params.id); res.json({ ok: true }); });
app.get('/api/audit', (_q, res) => res.json(listAudit()));

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status = err instanceof ValidationError ? 400 : err.status && err.status >= 400 && err.status < 600 ? err.status : 500;
  res.status(status).json({ error: redact(String(err.message ?? err)) });
});

app.listen(config.port, () => console.log(`ReleasePilot API on :${config.port} (Flagsmith key ${config.flagsmithKey ? 'set' : 'MISSING'}, Cohere key ${config.cohereKey ? 'set' : 'MISSING'})`));
