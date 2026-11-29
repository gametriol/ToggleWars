import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "./config.js";
import { FlagsmithClient } from "./flagsmith.js";

test("Flagsmith inventory uses the server Admin API key and omits credentials from the result", async () => {
  const config = loadConfig({
    RELEASEPILOT_SOURCE: "flagsmith",
    FLAGSMITH_API_KEY: "server-secret-test-key",
    FLAGSMITH_PROJECT_ID: "4201",
    FLAGSMITH_API_URL: "https://flags.example/api/v1",
  });
  const requests: Array<{ url: string; authorization: string | null }> = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    requests.push({ url, authorization: headers.get("Authorization") });
    const body = url.endsWith("/projects/4201/")
      ? { name: "Acme test" }
      : url.includes("page=2")
        ? { results: [{ id: 9, name: "Staging", api_key: "second-sdk-key" }], next: null }
        : url.includes("/environments/?project=")
          ? {
              results: [{ id: 8, name: "Production", api_key: "environment-sdk-key" }],
              next: "https://flags.example/api/v1/environments/?project=4201&page=2",
            }
          : url.endsWith("/features/")
            ? [{ id: 2, name: "sample_flag", created_date: "2025-01-01T00:00:00Z" }]
            : url.includes("/featurestates/")
              ? [{
              feature: { id: 2, name: "sample_flag" },
              enabled: true,
              updated_at: "2025-01-01T00:00:00Z",
            }]
              : { results: [], next: null };
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    const snapshot = await new FlagsmithClient(config).loadSnapshot();
    const serialized = JSON.stringify(snapshot);

    assert.equal(snapshot.projectName, "Acme test");
    assert.deepEqual(snapshot.environments, ["Production", "Staging"]);
    assert.equal(snapshot.features[0]?.states.Production?.enabled, true);
    assert.equal(requests.length, 6);
    assert.ok(
      requests.every(
        (request) => request.authorization === "Api-Key server-secret-test-key",
      ),
    );
    assert.equal(serialized.includes("server-secret-test-key"), false);
    assert.equal(serialized.includes("environment-sdk-key"), false);
    assert.equal(serialized.includes("second-sdk-key"), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Flagsmith pagination cannot forward credentials to a different host", async () => {
  const config = loadConfig({
    RELEASEPILOT_SOURCE: "flagsmith",
    FLAGSMITH_API_KEY: "server-secret-test-key",
    FLAGSMITH_PROJECT_ID: "4201",
    FLAGSMITH_API_URL: "https://flags.example/api/v1",
  });
  const originalFetch = globalThis.fetch;
  const requestedUrls: string[] = [];
  globalThis.fetch = async (input) => {
    const url = String(input);
    requestedUrls.push(url);
    const body = url.endsWith("/projects/4201/")
      ? { name: "Acme test" }
      : { results: [], next: "https://attacker.example/collect" };
    return new Response(JSON.stringify(body), { status: 200 });
  };
  try {
    await assert.rejects(
      new FlagsmithClient(config).loadSnapshot(),
      /unexpected host/i,
    );
    assert.equal(
      requestedUrls.some((url) => url.startsWith("https://attacker.example")),
      false,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Flagsmith mode fails closed when credentials are missing", () => {
  assert.throws(
    () => loadConfig({ RELEASEPILOT_SOURCE: "flagsmith" }),
    /requires FLAGSMITH_API_KEY and FLAGSMITH_PROJECT_ID/,
  );
});
