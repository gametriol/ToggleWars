import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import type { AddressInfo } from "node:net";
import { createApp } from "./app.js";
import { loadFixture } from "./fixture.js";
import { AuditStore } from "./store.js";

async function withServer(run: (baseUrl: string) => Promise<void>) {
  const store = new AuditStore(":memory:");
  const app = createApp({
    store,
    source: { loadSnapshot: async () => loadFixture() },
    sourceMode: "fixture",
  });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    store.close();
  }
}

async function postJson<T>(url: string, value: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
  return { response, body: (await response.json()) as T };
}

test("audit endpoint returns fixture evidence without credentials", async () => {
  await withServer(async (baseUrl) => {
    const { response, body } = await postJson<{
      audit: { id: string; source: string; findings: Array<{ name: string }> };
    }>(`${baseUrl}/api/audits`, {});

    assert.equal(response.status, 201);
    assert.equal(body.audit.source, "fixture");
    assert.equal(body.audit.findings.length, 6);
    assert.equal(JSON.stringify(body).includes("api_key"), false);
  });
});

test("approval gates are ordered and never mutate Flagsmith state", async () => {
  await withServer(async (baseUrl) => {
    const auditResponse = await postJson<{
      audit: { id: string; findings: Array<{ name: string; classification: string }> };
    }>(`${baseUrl}/api/audits`, {});
    const audit = auditResponse.body.audit;
    const common = {
      auditId: audit.id,
      actor: "Release manager",
      decision: "approved",
    };

    const protectedResponse = await postJson(`${baseUrl}/api/approvals`, {
      ...common,
      flagName: "emergency_billing_kill_switch",
      gate: "code_cleanup",
    });
    assert.equal(protectedResponse.response.status, 409);

    const earlyPr = await postJson(`${baseUrl}/api/approvals`, {
      ...common,
      gate: "pr_ready",
    });
    assert.equal(earlyPr.response.status, 409);

    for (const name of ["new_checkout_flow", "legacy_promo_banner"]) {
      const codeApproval = await postJson(`${baseUrl}/api/approvals`, {
        ...common,
        flagName: name,
        gate: "code_cleanup",
      });
      assert.equal(codeApproval.response.status, 201);
    }

    const prApproval = await postJson(`${baseUrl}/api/approvals`, {
      ...common,
      gate: "pr_ready",
    });
    assert.equal(prApproval.response.status, 201);

    const archiveApproval = await postJson(`${baseUrl}/api/approvals`, {
      ...common,
      flagName: "new_checkout_flow",
      gate: "archive",
    });
    assert.equal(archiveApproval.response.status, 201);

    const noArchiveRoute = await fetch(`${baseUrl}/api/flags/new_checkout_flow/archive`, {
      method: "POST",
    });
    assert.equal(noArchiveRoute.status, 404);
  });
});

test("stale audit approvals are rejected and approval history is persisted", async () => {
  await withServer(async (baseUrl) => {
    const first = await postJson<{ audit: { id: string } }>(`${baseUrl}/api/audits`, {});
    const firstAuditId = first.body.audit.id;
    const second = await postJson<{ audit: { id: string } }>(`${baseUrl}/api/audits`, {});
    assert.notEqual(second.body.audit.id, firstAuditId);

    const stale = await postJson(`${baseUrl}/api/approvals`, {
      auditId: firstAuditId,
      flagName: "new_checkout_flow",
      gate: "code_cleanup",
      decision: "approved",
      actor: "Operator",
    });
    assert.equal(stale.response.status, 409);

    const approved = await postJson<{ approval: { id: number } }>(
      `${baseUrl}/api/approvals`,
      {
        auditId: second.body.audit.id,
        flagName: "new_checkout_flow",
        gate: "code_cleanup",
        decision: "approved",
        actor: "Operator",
      },
    );
    assert.equal(approved.response.status, 201);
    const history = await fetch(`${baseUrl}/api/audits/${second.body.audit.id}/approvals`);
    const body = (await history.json()) as { approvals: unknown[] };
    assert.equal(body.approvals.length, 1);
  });
});

test("invalid approval payload gets a sanitized validation error", async () => {
  await withServer(async (baseUrl) => {
    const { response, body } = await postJson<{ error: string }>(
      `${baseUrl}/api/approvals`,
      { actor: "", gate: "delete_flag", secret: "not-returned" },
    );
    const text = JSON.stringify(body);

    assert.equal(response.status, 400);
    assert.equal(text.includes("not-returned"), false);
    assert.match(body.error, /invalid/i);
  });
});
