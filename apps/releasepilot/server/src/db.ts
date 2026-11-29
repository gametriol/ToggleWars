import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { config, redact } from './config.js';

export const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY, ts TEXT NOT NULL, actor TEXT NOT NULL, type TEXT NOT NULL,
  tool TEXT, project_id INTEGER, environment TEXT, feature TEXT,
  previous TEXT, next TEXT, result TEXT NOT NULL, detail TEXT, approval_id TEXT, conversation_id TEXT
);
CREATE TABLE IF NOT EXISTS approvals (
  id TEXT PRIMARY KEY, created_at TEXT NOT NULL, decided_at TEXT, conversation_id TEXT,
  kind TEXT NOT NULL, project_id INTEGER NOT NULL, environment_id INTEGER, environment_name TEXT,
  is_production INTEGER NOT NULL, feature TEXT NOT NULL, params TEXT NOT NULL, plan TEXT NOT NULL,
  status TEXT NOT NULL, result TEXT
);`);

export type AuditType =
  | 'tool_call' | 'recommendation' | 'approval_requested' | 'approved' | 'rejected' | 'executed' | 'execution_failed';

export interface AuditEntry {
  actor: 'agent' | 'user' | 'system'; type: AuditType; tool?: string; projectId?: number;
  environment?: string; feature?: string; previous?: unknown; next?: unknown;
  result: 'success' | 'failure' | 'n/a'; detail?: string; approvalId?: string; conversationId?: string;
}

const json = (v: unknown) => (v === undefined ? null : redact(JSON.stringify(v)));

export function audit(e: AuditEntry): string {
  const id = randomUUID();
  db.prepare(`INSERT INTO audit_log VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, new Date().toISOString(), e.actor, e.type, e.tool ?? null, e.projectId ?? null,
    e.environment ?? null, e.feature ?? null, json(e.previous), json(e.next), e.result,
    e.detail ? redact(e.detail) : null, e.approvalId ?? null, e.conversationId ?? null,
  );
  return id;
}

const parse = (s: unknown) => (typeof s === 'string' ? JSON.parse(s) : null);

export function listAudit(limit = 200) {
  return (db.prepare('SELECT * FROM audit_log ORDER BY ts DESC LIMIT ?').all(limit) as any[]).map((r) => ({
    ...r, previous: parse(r.previous), next: parse(r.next),
  }));
}
