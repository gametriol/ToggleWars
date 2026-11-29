import { existsSync } from "node:fs";
import express from "express";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { loadFixture } from "./fixture.js";
import { FlagsmithClient } from "./flagsmith.js";
import { AuditStore } from "./store.js";

const config = loadConfig();
const store = new AuditStore(config.RELEASEPILOT_DB_PATH);
const source =
  config.RELEASEPILOT_SOURCE === "fixture"
    ? { loadSnapshot: async () => loadFixture() }
    : new FlagsmithClient(config);
const app = createApp({
  store,
  source,
  sourceMode: config.RELEASEPILOT_SOURCE,
});

const here = fileURLToPath(new URL(".", import.meta.url));
const clientDir = resolve(here, "../../client");
if (existsSync(clientDir)) {
  app.use(express.static(clientDir, { index: false }));
  app.get("*path", (_req, res) => res.sendFile(resolve(clientDir, "index.html")));
}

const host = process.env.HOST || "0.0.0.0";
const server = app.listen(config.PORT, host, () => {
  console.log(`FlagDoctor API listening on http://${host}:${config.PORT}`);
});
function shutdown() {
  server.close(() => {
    store.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
