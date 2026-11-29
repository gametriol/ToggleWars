import { createHash } from "node:crypto";

export type Classification =
  | "OBSOLETE_FULL_ROLLOUT"
  | "OBSOLETE_RETIRED"
  | "PROTECTED_KILL_SWITCH"
  | "ACTIVE_IN_FLIGHT"
  | "NEEDS_HUMAN_REVIEW";

export type ApprovalGate = "code_cleanup" | "pr_ready" | "archive";
export type ApprovalDecision = "approved" | "declined";

export interface EnvironmentState {
  enabled: boolean;
  value: unknown;
  segmentOverrides: number;
  identityOverrides: number;
  variants: number;
}

export interface FeatureInput {
  id: string;
  name: string;
  type: string;
  description: string;
  tags: string[];
  createdAt: string;
  updatedAt?: string;
  states: Record<string, EnvironmentState>;
  sourceReferences: string[];
  testReferences: string[];
  dynamicReference: boolean;
}

export interface AuditSnapshot {
  source: "fixture" | "flagsmith";
  projectName: string;
  environments: string[];
  features: FeatureInput[];
}

export interface Finding extends FeatureInput {
  classification: Classification;
  rationale: string;
  ageDays: number;
  fingerprint: string;
}

export interface AuditRun {
  id: string;
  createdAt: string;
  source: AuditSnapshot["source"];
  projectName: string;
  environments: string[];
  findings: Finding[];
}

export interface ApprovalEvent {
  id: number;
  auditId: string;
  findingName: string | null;
  fingerprint: string;
  gate: ApprovalGate;
  decision: ApprovalDecision;
  actor: string;
  rationale: string;
  createdAt: string;
}

const killSwitchPattern =
  /kill[_ -]?switch|circuit[_ -]?breaker|maintenance|emergency|fallback|ops[_ -]|disable_|throttle|rate[_ -]?limit|readonly/i;
const retiredPattern = /deprecated|retired|campaign ended|legacy/i;

function stableFingerprint(feature: FeatureInput): string {
  const hashable = {
    id: feature.id,
    name: feature.name,
    type: feature.type,
    description: feature.description,
    tags: [...feature.tags].sort(),
    createdAt: feature.createdAt,
    updatedAt: feature.updatedAt ?? null,
    states: Object.fromEntries(
      Object.entries(feature.states).sort(([a], [b]) => a.localeCompare(b)),
    ),
    sourceReferences: [...feature.sourceReferences].sort(),
    testReferences: [...feature.testReferences].sort(),
    dynamicReference: feature.dynamicReference,
  };
  return createHash("sha256").update(JSON.stringify(hashable)).digest("hex");
}

export function classifyFeature(
  feature: FeatureInput,
  now = new Date(),
  expectedEnvironmentCount = Object.keys(feature.states).length,
): Finding {
  const ageDays = Math.max(
    0,
    Math.floor(
      (now.getTime() -
        new Date(feature.updatedAt ?? feature.createdAt).getTime()) /
        86_400_000,
    ),
  );
  const stateValues = Object.values(feature.states);
  const overrides = stateValues.reduce(
    (sum, state) => sum + state.segmentOverrides + state.identityOverrides,
    0,
  );
  const words = [feature.name, feature.description, ...feature.tags].join(" ");
  const allEnvironmentsPresent =
    stateValues.length === expectedEnvironmentCount && stateValues.length > 0;
  const uniformEnabled =
    stateValues.length > 0 &&
    stateValues.every((state) => state.enabled === stateValues[0]?.enabled);
  const uniformValue =
    stateValues.length > 0 &&
    stateValues.every(
      (state) => JSON.stringify(state.value) === JSON.stringify(stateValues[0]?.value),
    );
  const referenceCount =
    feature.sourceReferences.length + feature.testReferences.length;
  let classification: Classification;
  let rationale: string;

  if (killSwitchPattern.test(words)) {
    classification = "PROTECTED_KILL_SWITCH";
    rationale = "Operational or kill-switch language protects this flag from cleanup.";
  } else if (!allEnvironmentsPresent) {
    classification = "NEEDS_HUMAN_REVIEW";
    rationale = "State evidence is missing for at least one environment.";
  } else if (feature.type.toUpperCase() === "MULTIVARIATE") {
    classification = "ACTIVE_IN_FLIGHT";
    rationale = "Multivariate flags may represent an active experiment.";
  } else if (!uniformEnabled || !uniformValue || overrides > 0) {
    classification = "ACTIVE_IN_FLIGHT";
    rationale = "Environment states differ or active segment/identity overrides exist.";
  } else if (ageDays < 30) {
    classification = "ACTIVE_IN_FLIGHT";
    rationale = "The flag changed within the 30-day stability window.";
  } else if (feature.dynamicReference || referenceCount === 0) {
    classification = "NEEDS_HUMAN_REVIEW";
    rationale = feature.dynamicReference
      ? "Dynamic flag lookup prevents reliable static reference analysis."
      : "No code references were found; another consumer may still depend on this flag.";
  } else if (stateValues[0]?.enabled) {
    classification = "OBSOLETE_FULL_ROLLOUT";
    rationale =
      "Enabled consistently across environments, old enough, and has static code references.";
  } else if (retiredPattern.test(words)) {
    classification = "OBSOLETE_RETIRED";
    rationale =
      "Disabled consistently and explicitly marked deprecated or retired.";
  } else {
    classification = "NEEDS_HUMAN_REVIEW";
    rationale = "Disabled state alone is not evidence that a flag is obsolete.";
  }

  return {
    ...feature,
    classification,
    rationale,
    ageDays,
    fingerprint: stableFingerprint(feature),
  };
}

export function buildAudit(snapshot: AuditSnapshot, now = new Date()): AuditRun {
  return {
    id: crypto.randomUUID(),
    createdAt: now.toISOString(),
    source: snapshot.source,
    projectName: snapshot.projectName,
    environments: snapshot.environments,
    findings: snapshot.features.map((feature) =>
      classifyFeature(feature, now, snapshot.environments.length),
    ),
  };
}
