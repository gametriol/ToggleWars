import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { runTraffic } from './traffic.js';

const exec = promisify(execFile);
const FILE = 'data/events.json';
let db = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { exposures: {}, conversions: {} };
const save = () => { fs.mkdirSync('data', { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(db)); };

// Local mirror of the events we send to Flagsmith (same rules: first variation wins,
// conversions only count after exposure). Flagsmith remains the source of truth for results.
function record(type, id, variant) {
  if (type === 'exposure') { if (!db.exposures[id]) db.exposures[id] = variant; }
  else if (db.exposures[id]) db.conversions[id] = true;
  save();
}
function stats() {
  const out = {};
  for (const [id, v] of Object.entries(db.exposures)) {
    out[v] ??= { visitors: 0, conversions: 0 };
    out[v].visitors++;
    if (db.conversions[id]) out[v].conversions++;
  }
  for (const s of Object.values(out)) s.rate = s.visitors ? s.conversions / s.visitors : 0;
  return out;
}

const expPath = () => {
  const env = process.env.FLAGSMITH_ENVIRONMENT_KEY || process.env.VITE_FLAGSMITH_ENVIRONMENT_KEY;
  const id = process.env.FLAGSMITH_EXPERIMENT_ID;
  if (!env || !id) throw new Error('Set FLAGSMITH_ENVIRONMENT_KEY and FLAGSMITH_EXPERIMENT_ID in .env (see README).');
  return `api/v1/environments/${env}/experiments/${id}/`;
};
// Admin API calls go through the Flagsmith CLI so its login credentials are used (no key handled here).
const cli = async args => {
  let stdout;
  try { ({ stdout } = await exec('flagsmith', ['api', ...args, '--json'])); }
  catch (e) { throw new Error([e.stderr, e.stdout, e.message].filter(Boolean).join('\n').trim() || 'Flagsmith CLI request failed.'); }
  if (!stdout.trim()) return null;
  try { return JSON.parse(stdout); }
  catch { throw new Error(`Flagsmith CLI returned invalid JSON: ${stdout.trim()}`); }
};
const rateLimitMessage = error => {
  const detail = error.message || String(error);
  if (!/\b429\b|too many requests|rate.?limit/i.test(detail)) return null;
  const retry = detail.match(/(?:retry[-_ ]after|available in|wait(?:ing)?(?:\s+for)?)\D{0,20}(\d+)\s*(?:s|sec(?:ond)?s)?/i);
  return retry ? `Next refresh available in ${retry[1]} seconds.` : 'Refresh is rate-limited. Please try again later.';
};

const app = express();
app.use(express.json());
app.post('/api/track', (req, res) => { const { type, identity, variant } = req.body; record(type, identity, variant); res.sendStatus(204); });
app.get('/api/stats', (_q, res) => res.json(stats()));
app.post('/api/reset', (_q, res) => { db = { exposures: {}, conversions: {} }; save(); res.sendStatus(204); });
app.post('/api/traffic', async (req, res) => {
  try { res.json(await runTraffic(Math.min(Number(req.body.users) || 300, 2000), record)); }
  catch (e) { res.status(500).json({ error: e.message }); }
});
app.get('/api/flagsmith/results', async (_q, res) => {
  try { res.json(await cli([expPath() + 'results/'])); } catch (e) { res.status(502).json({ error: e.message }); }
});
app.post('/api/flagsmith/refresh', async (_q, res) => {
  try {
    const result = await cli([expPath() + 'results/refresh/', '-X', 'POST']);
    res.json(result ?? { message: 'Refresh requested.' });
  } catch (e) {
    const message = rateLimitMessage(e);
    if (message) return res.status(429).json({ message });
    res.status(502).json({ error: e.message });
  }
});
if (process.env.NODE_ENV === 'production') {
  app.use(express.static('dist'));
  app.get('*', (_q, res) => res.sendFile(path.resolve('dist/index.html')));
}
app.listen(process.env.PORT || 8787, () => console.log('ConversionLab API on :' + (process.env.PORT || 8787)));
