import express, { type Request, type Response } from "express";
import type { NextFunction } from "express";
import { z } from "zod";
import {
  type ApprovalEvent,
  type ApprovalGate,
  type Classification,
  buildAudit,
} from "./domain.js";
import { AuditStore } from "./store.js";

export interface SnapshotSource {
  loadSnapshot(): Promise<Parameters<typeof buildAudit>[0]>;
}

export interface AppOptions {
  store: AuditStore;
  source: SnapshotSource;
  sourceMode: "fixture" | "flagsmith";
}

const approvalSchema = z.object({
  auditId: z.uuid(),
  flagName: z.string().trim().min(1).max(200).nullable().optional(),
  gate: z.enum(["code_cleanup", "pr_ready", "archive"]),
  decision: z.enum(["approved", "declined"]),
  actor: z.string().trim().min(1).max(120),
  rationale: z.string().trim().max(1000).default(""),
});

const obsoleteClasses = new Set<Classification>([
  "OBSOLETE_FULL_ROLLOUT",
  "OBSOLETE_RETIRED",
]);

function currentApproval(
  approvals: ApprovalEvent[],
  gate: ApprovalGate,
  findingName: string | null,
): ApprovalEvent | undefined {
  return approvals
    .filter(
      (approval) =>
        approval.gate === gate && approval.findingName === findingName,
    )
    .at(-1);
}

function sendError(res: Response, status: number, message: string): void {
  res.status(status).json({ error: message });
}

export function createApp(options: AppOptions) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", source: options.sourceMode });
  });

  app.get("/api/audits", (_req, res) => {
    res.json({ audits: options.store.listAudits() });
  });

  app.get("/api/audits/latest", (_req, res) => {
    res.json({ audit: options.store.latestAudit() });
  });

  app.get("/api/audits/:id", (req, res) => {
    const audit = options.store.getAudit(req.params.id);
    if (!audit) return sendError(res, 404, "Audit not found.");
    res.json({ audit });
  });

  app.get("/api/audits/:id/approvals", (req, res) => {
    if (!options.store.getAudit(req.params.id)) {
      return sendError(res, 404, "Audit not found.");
    }
    res.json({ approvals: options.store.listApprovals(req.params.id) });
  });

  app.post("/api/audits", async (_req, res) => {
    try {
      const snapshot = await options.source.loadSnapshot();
      const audit = buildAudit(snapshot);
      options.store.saveAudit(audit);
      res.status(201).json({ audit });
    } catch {
      sendError(
        res,
        502,
        options.sourceMode === "flagsmith"
          ? "Unable to read the Flagsmith project. Check server configuration and connectivity."
          : "Unable to load the local audit fixture.",
      );
    }
  });

  app.post("/api/approvals", (req, res) => {
    const parsed = approvalSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 400, "Approval request is invalid.");
    }
    const input = parsed.data;
    const latest = options.store.latestAudit();
    if (!latest || latest.id !== input.auditId) {
      return sendError(res, 409, "Audit is stale. Run a fresh audit before approval.");
    }
    const approvals = options.store.listApprovals(input.auditId);
    let findingFingerprint = "audit";

    if (input.gate === "pr_ready") {
      if (input.flagName) {
        return sendError(res, 400, "PR-ready approval applies to the whole audit.");
      }
      const candidates = latest.findings.filter((finding) =>
        obsoleteClasses.has(finding.classification),
      );
      if (candidates.length === 0) {
        return sendError(res, 409, "There are no cleanup candidates to approve.");
      }
      if (
        input.decision === "approved" &&
        candidates.some(
          (finding) =>
            currentApproval(approvals, "code_cleanup", finding.name)?.decision !==
            "approved",
        )
      ) {
        return sendError(
          res,
          409,
          "Approve each cleanup candidate at the code-cleanup gate first.",
        );
      }
    } else {
      if (!input.flagName) {
        return sendError(res, 400, "A flag name is required for this approval gate.");
      }
      const finding = latest.findings.find(
        (candidate) => candidate.name === input.flagName,
      );
      if (!finding) return sendError(res, 404, "Flag not found in this audit.");
      findingFingerprint = finding.fingerprint;
      if (
        input.gate === "code_cleanup" &&
        input.decision === "approved" &&
        !obsoleteClasses.has(finding.classification)
      ) {
        return sendError(
          res,
          409,
          "Only evidence-classified cleanup candidates can pass this gate.",
        );
      }
      if (input.gate === "archive" && input.decision === "approved") {
        const code = currentApproval(approvals, "code_cleanup", finding.name);
        const pr = currentApproval(approvals, "pr_ready", null);
        if (code?.decision !== "approved" || pr?.decision !== "approved") {
          return sendError(
            res,
            409,
            "Code-cleanup and PR-ready approvals are required before archive approval.",
          );
        }
      }
    }

    const event = options.store.saveApproval({
      auditId: input.auditId,
      findingName: input.gate === "pr_ready" ? null : input.flagName ?? null,
      fingerprint: findingFingerprint,
      gate: input.gate,
      decision: input.decision,
      actor: input.actor,
      rationale: input.rationale,
      createdAt: new Date().toISOString(),
    });
    res.status(201).json({ approval: event });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError) {
      return sendError(res, 400, "Request body must contain valid JSON.");
    }
    sendError(res, 500, "Unexpected server error.");
  });

  return app;
}
