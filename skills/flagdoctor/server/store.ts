import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type {
  ApprovalEvent,
  ApprovalGate,
  ApprovalDecision,
  AuditRun,
} from "./domain.js";

type ApprovalRow = {
  id: number;
  audit_id: string;
  finding_name: string | null;
  fingerprint: string;
  gate: ApprovalGate;
  decision: ApprovalDecision;
  actor: string;
  rationale: string;
  created_at: string;
};

function mapApproval(row: ApprovalRow): ApprovalEvent {
  return {
    id: row.id,
    auditId: row.audit_id,
    findingName: row.finding_name,
    fingerprint: row.fingerprint,
    gate: row.gate,
    decision: row.decision,
    actor: row.actor,
    rationale: row.rationale,
    createdAt: row.created_at,
  };
}

export class AuditStore {
  private readonly db: Database.Database;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") {
      const absolutePath = resolve(dbPath);
      mkdirSync(dirname(absolutePath), { recursive: true });
      this.db = new Database(absolutePath);
    } else {
      this.db = new Database(dbPath);
    }
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS audit_runs (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        source TEXT NOT NULL CHECK (source IN ('fixture', 'flagsmith')),
        project_name TEXT NOT NULL,
        environments_json TEXT NOT NULL,
        findings_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS approval_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        audit_id TEXT NOT NULL REFERENCES audit_runs(id),
        finding_name TEXT,
        fingerprint TEXT NOT NULL,
        gate TEXT NOT NULL CHECK (gate IN ('code_cleanup', 'pr_ready', 'archive')),
        decision TEXT NOT NULL CHECK (decision IN ('approved', 'declined')),
        actor TEXT NOT NULL,
        rationale TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS approval_events_audit_idx
        ON approval_events (audit_id, id);
    `);
  }

  saveAudit(audit: AuditRun): void {
    this.db
      .prepare(
        `INSERT INTO audit_runs
          (id, created_at, source, project_name, environments_json, findings_json)
         VALUES (@id, @createdAt, @source, @projectName, @environments, @findings)`,
      )
      .run({
        id: audit.id,
        createdAt: audit.createdAt,
        source: audit.source,
        projectName: audit.projectName,
        environments: JSON.stringify(audit.environments),
        findings: JSON.stringify(audit.findings),
      });
  }

  getAudit(id: string): AuditRun | null {
    const row = this.db
      .prepare("SELECT * FROM audit_runs WHERE id = ?")
      .get(id) as
      | {
          id: string;
          created_at: string;
          source: AuditRun["source"];
          project_name: string;
          environments_json: string;
          findings_json: string;
        }
      | undefined;
    if (!row) return null;
    return {
      id: row.id,
      createdAt: row.created_at,
      source: row.source,
      projectName: row.project_name,
      environments: JSON.parse(row.environments_json) as string[],
      findings: JSON.parse(row.findings_json) as AuditRun["findings"],
    };
  }

  latestAudit(): AuditRun | null {
    const row = this.db
      .prepare("SELECT id FROM audit_runs ORDER BY created_at DESC, rowid DESC LIMIT 1")
      .get() as { id: string } | undefined;
    return row ? this.getAudit(row.id) : null;
  }

  listAudits(limit = 25): AuditRun[] {
    const rows = this.db
      .prepare("SELECT id FROM audit_runs ORDER BY created_at DESC, rowid DESC LIMIT ?")
      .all(limit) as Array<{ id: string }>;
    return rows.map(({ id }) => this.getAudit(id)).filter((audit): audit is AuditRun => audit !== null);
  }

  saveApproval(input: {
    auditId: string;
    findingName: string | null;
    fingerprint: string;
    gate: ApprovalGate;
    decision: ApprovalDecision;
    actor: string;
    rationale: string;
    createdAt: string;
  }): ApprovalEvent {
    const result = this.db
      .prepare(
        `INSERT INTO approval_events
          (audit_id, finding_name, fingerprint, gate, decision, actor, rationale, created_at)
         VALUES (@auditId, @findingName, @fingerprint, @gate, @decision, @actor, @rationale, @createdAt)`,
      )
      .run(input);
    return {
      id: Number(result.lastInsertRowid),
      auditId: input.auditId,
      findingName: input.findingName,
      fingerprint: input.fingerprint,
      gate: input.gate,
      decision: input.decision,
      actor: input.actor,
      rationale: input.rationale,
      createdAt: input.createdAt,
    };
  }

  listApprovals(auditId: string): ApprovalEvent[] {
    const rows = this.db
      .prepare("SELECT * FROM approval_events WHERE audit_id = ? ORDER BY id")
      .all(auditId) as ApprovalRow[];
    return rows.map(mapApproval);
  }

  close(): void {
    this.db.close();
  }
}
