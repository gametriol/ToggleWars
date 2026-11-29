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

export interface Finding {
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
  classification: Classification;
  rationale: string;
  ageDays: number;
  fingerprint: string;
}

export interface AuditRun {
  id: string;
  createdAt: string;
  source: "fixture" | "flagsmith";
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
