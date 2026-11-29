import assert from "node:assert/strict";
import test from "node:test";
import { buildAudit, classifyFeature } from "./domain.js";
import { loadFixture } from "./fixture.js";

const now = new Date("2026-11-29T00:00:00.000Z");

test("fixture classifies cleanup candidates conservatively", () => {
  const audit = buildAudit(loadFixture(), now);
  const byName = new Map(audit.findings.map((finding) => [finding.name, finding]));

  assert.equal(byName.get("new_checkout_flow")?.classification, "OBSOLETE_FULL_ROLLOUT");
  assert.equal(byName.get("legacy_promo_banner")?.classification, "OBSOLETE_RETIRED");
  assert.equal(byName.get("emergency_billing_kill_switch")?.classification, "PROTECTED_KILL_SWITCH");
  assert.equal(byName.get("ai_invoice_summary")?.classification, "ACTIVE_IN_FLIGHT");
  assert.equal(byName.get("semantic_search_v2")?.classification, "ACTIVE_IN_FLIGHT");
  assert.equal(byName.get("rec_engine_variant")?.classification, "ACTIVE_IN_FLIGHT");
});

test("missing environment evidence cannot be classified as obsolete", () => {
  const feature = loadFixture().features[0]!;
  delete feature.states.Production;
  const finding = classifyFeature(feature, now, 3);

  assert.equal(finding.classification, "NEEDS_HUMAN_REVIEW");
  assert.match(finding.rationale, /missing/i);
});

test("disabled state without deprecation evidence requires review", () => {
  const feature = loadFixture().features[1]!;
  feature.name = "general_promo_banner";
  feature.description = "Temporarily disabled.";
  feature.tags = ["marketing"];
  const finding = classifyFeature(feature, now);

  assert.equal(finding.classification, "NEEDS_HUMAN_REVIEW");
});

test("finding fingerprint changes when its evidence changes", () => {
  const feature = loadFixture().features[0]!;
  const before = classifyFeature(feature, now);
  const after = classifyFeature(
    { ...feature, states: { ...feature.states, Production: { ...feature.states.Production!, enabled: false } } },
    now,
  );

  assert.notEqual(before.fingerprint, after.fingerprint);
});
