// Safety-logic tests against a LOCAL FAKE of the Flagsmith Admin API (not real Flagsmith).
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

let patches = 0, mode: 'ok' | 'fail' | 'ignore' = 'ok';
const states: Record<string, any> = {
  stg: { id: 1, feature: 100, enabled: true, feature_state_value: 'control', multivariate_feature_state_values: [{ id: 9, multivariate_feature_option: 500, percentage_allocation: 25 }] },
  prd: { id: 2, feature: 100, enabled: true, feature_state_value: 'control', multivariate_feature_state_values: [{ id: 8, multivariate_feature_option: 500, percentage_allocation: 5 }] },
};
const feature = { id: 100, name: 'new_dashboard', type: 'MULTIVARIATE', default_enabled: false, project: 1, multivariate_options: [{ id: 500 }] };
const server = http.createServer((req, res) => {
  let body = ''; req.on('data', (c) => (body += c)); req.on('end', () => {
    const url = new URL(req.url!, 'http://x'); const send = (c: number, d: unknown) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(d)); };
    const p = url.pathname;
    if (p === '/api/v1/projects/') return send(200, [{ id: 1, name: 'demo' }]);
    if (p === '/api/v1/environments/') return send(200, { results: [{ id: 10, name: 'Staging', api_key: 'stg', project: 1 }, { id: 11, name: 'Production', api_key: 'prd', project: 1 }] });
    if (p === '/api/v1/projects/1/features/') return send(200, { results: [feature] });
    const m = p.match(/environments\/(stg|prd)\/featurestates\/(\d+)?/);
    if (m && req.method === 'GET') return send(200, { results: [states[m[1]]] });
    if (m && req.method === 'PATCH') {
      patches++;
      if (mode === 'fail') return send(500, { detail: 'boom' });
      if (mode === 'ignore') return send(200, states[m[1]]);
      const b = JSON.parse(body); Object.assign(states[m[1]], b); return send(200, states[m[1]]);
    }
    send(404, {});
  });
});

test('safety pipeline', async (t) => {
  await new Promise<void>((r) => server.listen(0, r));
  process.env.FLAGSMITH_API_URL = `http://127.0.0.1:${(server.address() as any).port}/api/v1`;
  process.env.FLAGSMITH_API_KEY = 'test-key-123456'; process.env.DB_PATH = ':memory:';
  const ops = await import('./operations.js'); const { listAudit } = await import('./db.js');
  const propose = (pct: number) => ops.propose('configure_rollout', { project_id: 1, environment_id: 11, feature_name: 'new_dashboard', percentage: pct }, 'c1');

  await t.test('propose never mutates Flagsmith and warns about production', async () => {
    const r = await propose(10);
    assert.equal(r.executed, false); assert.equal(patches, 0);
    assert.ok(r.plan.warnings.some((w) => w.includes('PRODUCTION')));
    assert.deepEqual((r.plan.before as any).rollout_percentage, 5);
    mode = 'ok'; await ops.reject(r.approval_id);
  });
  await t.test('production requires typed environment confirmation', async () => {
    const r = await propose(10);
    await assert.rejects(ops.approveAndExecute(r.approval_id), ops.ValidationError);
    await assert.rejects(ops.approveAndExecute(r.approval_id, 'staging'), ops.ValidationError);
    assert.equal(patches, 0);
    const done = await ops.approveAndExecute(r.approval_id, 'Production');
    assert.equal(done.ok, true); assert.equal(patches, 1);
    await assert.rejects(ops.approveAndExecute(r.approval_id, 'Production'), ops.ValidationError); // no double execution
    const ex = listAudit().find((a) => a.type === 'executed')!;
    assert.equal(ex.previous.rollout_percentage, 5); assert.equal(ex.next.rollout_percentage, 10);
  });
  await t.test('API failure is reported as failed, never as success', async () => {
    mode = 'fail'; const r = await propose(25);
    const out = await ops.approveAndExecute(r.approval_id, 'Production');
    assert.equal(out.ok, false); assert.equal(ops.getApproval(r.approval_id)!.status, 'failed');
    assert.ok(listAudit().some((a) => a.type === 'execution_failed' && a.result === 'failure'));
  });
  await t.test('read-back mismatch is detected', async () => {
    mode = 'ignore'; const r = await propose(25);
    const out: any = await ops.approveAndExecute(r.approval_id, 'Production');
    assert.equal(out.ok, false); assert.match(out.error, /Read-back mismatch/);
  });
  await t.test('invalid input and no-op are rejected at proposal time', async () => {
    mode = 'ok';
    await assert.rejects(propose(150), ops.ValidationError);
    await assert.rejects(propose(10), ops.ValidationError); // already at 10%
  });
  server.close();
});
