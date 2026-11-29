import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type {
  ApprovalEvent,
  ApprovalGate,
  AuditRun,
  Classification,
  Finding,
} from "./types.js";

type ApiResult<T> = T & { error?: string };

const classificationLabels: Record<Classification, string> = {
  OBSOLETE_FULL_ROLLOUT: "Full rollout",
  OBSOLETE_RETIRED: "Retired",
  PROTECTED_KILL_SWITCH: "Protected",
  ACTIVE_IN_FLIGHT: "In flight",
  NEEDS_HUMAN_REVIEW: "Review needed",
};

const gateLabels: Record<ApprovalGate, string> = {
  code_cleanup: "Code cleanup",
  pr_ready: "PR ready",
  archive: "Archive",
};

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const normalizedUrl = url.startsWith("/") ? url : `/${url}`;
  const response = await fetch(`${API_BASE}${normalizedUrl}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const body = (await response.json()) as ApiResult<T>;
  if (!response.ok) throw new Error(body.error ?? "Request failed.");
  return body;
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function StatusBadge({ value }: { value: Classification }) {
  return <span className={`badge badge-${value.toLowerCase()}`}>{classificationLabels[value]}</span>;
}

function App() {
  const [audits, setAudits] = useState<AuditRun[]>([]);
  const [audit, setAudit] = useState<AuditRun | null>(null);
  const [approvals, setApprovals] = useState<ApprovalEvent[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [actor, setActor] = useState("");
  const [rationale, setRationale] = useState("");
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [activePage, setActivePage] = useState<"overview" | "approvals" | "history">("overview");

  const loadAudit = useCallback(async (auditId?: string) => {
    const auditResponse = auditId
      ? await request<{ audit: AuditRun }>(`/api/audits/${auditId}`)
      : await request<{ audit: AuditRun | null }>("/api/audits/latest");
    const currentAudit = auditResponse.audit;
    setAudit(currentAudit);
    if (currentAudit) {
      const approvalResponse = await request<{ approvals: ApprovalEvent[] }>(
        `/api/audits/${currentAudit.id}/approvals`,
      );
      setApprovals(approvalResponse.approvals);
    } else {
      setApprovals([]);
    }
    return currentAudit;
  }, []);

  const loadHistory = useCallback(async () => {
    const response = await request<{ audits: AuditRun[] }>("/api/audits");
    setAudits(response.audits);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([loadAudit(), loadHistory()])
      .then(async ([latest]) => {
        if (active && !latest) await runAudit();
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load ReleasePilot.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // Load once at startup; audit refreshes are explicit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runAudit() {
    setRunning(true);
    setError("");
    setNotice("");
    try {
      const response = await request<{ audit: AuditRun }>("/api/audits", { method: "POST" });
      setAudit(response.audit);
      setSelected(null);
      setApprovals([]);
      await loadHistory();
      setNotice("Audit completed. Existing approvals do not carry over to new evidence.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to run the audit.");
    } finally {
      setRunning(false);
    }
  }

  async function recordApproval(gate: ApprovalGate, finding: Finding | null) {
    if (!audit) return;
    if (!actor.trim()) {
      setError("Enter your name before recording an approval.");
      return;
    }
    setError("");
    setNotice("");
    try {
      await request<{ approval: ApprovalEvent }>("/api/approvals", {
        method: "POST",
        body: JSON.stringify({
          auditId: audit.id,
          flagName: finding?.name ?? null,
          gate,
          decision: "approved",
          actor: actor.trim(),
          rationale: rationale.trim(),
        }),
      });
      await loadAudit(audit.id);
      setNotice(`${gateLabels[gate]} approval recorded in the audit history.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to record approval.");
    }
  }

  const selectedFinding = audit?.findings.find((finding) => finding.name === selected) ?? null;
  const counts = useMemo(() => {
    const values: Record<Classification, number> = {
      OBSOLETE_FULL_ROLLOUT: 0,
      OBSOLETE_RETIRED: 0,
      PROTECTED_KILL_SWITCH: 0,
      ACTIVE_IN_FLIGHT: 0,
      NEEDS_HUMAN_REVIEW: 0,
    };
    audit?.findings.forEach((finding) => {
      values[finding.classification] += 1;
    });
    return values;
  }, [audit]);

  if (loading) {
    return <main className="loading-screen"><div className="spinner" />Loading ReleasePilot…</main>;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={() => setActivePage("overview")}>
          <span className="brand-mark">R</span>
          <span>release<span className="brand-light">pilot</span></span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-card">
          <span className="workspace-avatar">AC</span>
          <span><strong>{audit?.projectName ?? "ReleasePilot"}</strong><small>Engineering</small></span>
          <span className="chevron">⌄</span>
        </div>
        <nav className="nav-list" aria-label="Main navigation">
          <button className={activePage === "overview" ? "nav-item active" : "nav-item"} onClick={() => setActivePage("overview")}>
            <span className="nav-icon">◫</span> Overview
          </button>
          <button className={activePage === "approvals" ? "nav-item active" : "nav-item"} onClick={() => setActivePage("approvals")}>
            <span className="nav-icon">✓</span> Approvals
            {approvals.length > 0 && <span className="nav-count">{approvals.length}</span>}
          </button>
          <button className={activePage === "history" ? "nav-item active" : "nav-item"} onClick={() => setActivePage("history")}>
            <span className="nav-icon">◷</span> Audit history
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><span className="help-icon">?</span><strong>Need a hand?</strong><small>Review the safety workflow and guidelines.</small><a href="https://agentskills.io/specification" target="_blank" rel="noreferrer">View documentation ↗</a></div>
          <div className="user-card"><span className="user-avatar">OP</span><span><strong>Operator</strong><small>Workspace member</small></span><button aria-label="User menu">•••</button></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{activePage === "overview" ? "Flag inventory" : activePage === "approvals" ? "Approvals" : "Audit history"}</strong></div>
          <div className="top-actions">
            {audit?.source === "fixture" ? <span className="source-pill"><i /> Demo data</span> : <span className="source-pill connected"><i /> Flagsmith connected</span>}
            <button className="icon-button" aria-label="Notifications">♧<span className="notification-dot" /></button>
            <span className="top-avatar">OP</span>
          </div>
        </header>

        <div className="page-wrap">
          {error && <div className="alert error-alert" role="alert"><strong>Something went wrong</strong><span>{error}</span><button onClick={() => setError("")}>×</button></div>}
          {notice && <div className="alert success-alert" role="status"><span>✓</span>{notice}<button onClick={() => setNotice("")}>×</button></div>}

          {activePage === "overview" && (
            <>
              <section className="page-heading">
                <div><div className="eyebrow">FEATURE FLAG GOVERNANCE</div><h1>Flag inventory</h1><p>Evidence-led insights to help you retire flag debt safely.</p></div>
                <button className="button button-primary" onClick={runAudit} disabled={running}>
                  {running ? <><span className="button-spinner" /> Auditing…</> : <><span>↻</span> Run new audit</>}
                </button>
              </section>
              {audit && (
                <>
                  <section className="summary-strip">
                    <div className="summary-context"><span className="summary-icon">◈</span><span><strong>{audit.projectName}</strong><small>{audit.environments.length} environments · Last audited {formatTime(audit.createdAt)}</small></span></div>
                    <span className="audit-id">AUDIT <b>{audit.id.slice(0, 8).toUpperCase()}</b></span>
                  </section>
                  <section className="metric-grid" aria-label="Flag classification summary">
                    <Metric label="Total flags" value={audit.findings.length} detail="across all environments" tone="blue" icon="⚑" />
                    <Metric label="Cleanup candidates" value={counts.OBSOLETE_FULL_ROLLOUT + counts.OBSOLETE_RETIRED} detail="require human approval" tone="green" icon="⌁" />
                    <Metric label="Active rollouts" value={counts.ACTIVE_IN_FLIGHT} detail="safely left untouched" tone="purple" icon="↗" />
                    <Metric label="Need attention" value={counts.PROTECTED_KILL_SWITCH + counts.NEEDS_HUMAN_REVIEW} detail="protected or uncertain" tone="amber" icon="!" />
                  </section>
                  <section className="panel inventory-panel">
                    <div className="panel-heading"><div><h2>Feature flags</h2><p>Compare environment states and review each recommendation.</p></div><div className="panel-meta"><span className="live-dot" /> Live inventory <button className="filter-button">☷ <span>Filter</span></button></div></div>
                    <div className="table-scroll"><table><thead><tr><th>FLAG</th>{audit.environments.map((environment) => <th key={environment}>{environment.toUpperCase()}</th>)}<th>CLASSIFICATION</th><th>REFERENCES</th><th /></tr></thead>
                      <tbody>{audit.findings.map((finding) => <tr key={finding.id} className={selected === finding.name ? "selected-row" : ""} onClick={() => setSelected(finding.name)} tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter") setSelected(finding.name); }}>
                        <td><span className="flag-name">{finding.name}</span><small className="flag-description">{finding.description}</small></td>
                        {audit.environments.map((environment) => <td key={environment}><EnvironmentStateCell state={finding.states[environment]} /></td>)}
                        <td><StatusBadge value={finding.classification} /></td>
                        <td><span className={finding.sourceReferences.length + finding.testReferences.length === 0 ? "ref-none" : "ref-count"}>{finding.sourceReferences.length + finding.testReferences.length} refs</span></td>
                        <td><button className="row-chevron" aria-label={`Review ${finding.name}`}>›</button></td>
                      </tr>)}</tbody>
                    </table></div>
                    <div className="table-footer"><span>Showing <b>{audit.findings.length}</b> of <b>{audit.findings.length}</b> flags</span><span>Audit powered by <b>{audit.source === "fixture" ? "local demo fixture" : "Flagsmith Admin API"}</b></span></div>
                  </section>
                  <div className="bottom-grid">
                    <section className="panel process-panel"><div className="panel-heading"><div><h2>Safety checkpoints</h2><p>Every change requires an explicit approval.</p></div><span className="secure-tag">⌑ Safety first</span></div>
                      <div className="checkpoint-list">
                        <Checkpoint number="01" title="Code cleanup" description="Approve a specific candidate before code changes." status={approvals.some((approval) => approval.gate === "code_cleanup" && approval.decision === "approved") ? "Approved" : "Pending"} />
                        <Checkpoint number="02" title="PR ready" description="Review evidence and approve the proposed pull request." status={approvals.some((approval) => approval.gate === "pr_ready" && approval.decision === "approved") ? "Approved" : "Locked"} />
                        <Checkpoint number="03" title="Archive flag" description="Archive is never automatic; approval is recorded only." status={approvals.some((approval) => approval.gate === "archive" && approval.decision === "approved") ? "Approved" : "Locked"} />
                      </div>
                    </section>
                    <section className="panel activity-panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>Approvals tied to this audit.</p></div><button className="text-button" onClick={() => setActivePage("history")}>View all →</button></div>
                      {approvals.length ? <div className="activity-list">{approvals.slice(-3).reverse().map((approval) => <ActivityItem key={approval.id} approval={approval} />)}</div> : <div className="empty-activity"><span>◷</span><strong>No approvals yet</strong><small>Approvals will appear here as your team reviews candidates.</small></div>}
                    </section>
                  </div>
                  {selectedFinding && <FindingDetail finding={selectedFinding} audit={audit} approvals={approvals} actor={actor} rationale={rationale} setActor={setActor} setRationale={setRationale} onApprove={recordApproval} />}
                </>
              )}
            </>
          )}

          {activePage === "approvals" && <ApprovalsPage audit={audit} approvals={approvals} actor={actor} rationale={rationale} setActor={setActor} setRationale={setRationale} onApprove={recordApproval} />}
          {activePage === "history" && <HistoryPage audits={audits} currentId={audit?.id ?? ""} onSelect={async (id) => { setError(""); try { await loadAudit(id); setActivePage("overview"); } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load audit."); } }} />}
        </div>
      </main>
    </div>
  );
}

function Metric({ label, value, detail, tone, icon }: { label: string; value: number; detail: string; tone: string; icon: string }) {
  return <div className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-copy"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div><span className={`metric-decoration ${tone}`}>↗</span></div>;
}

function EnvironmentStateCell({ state }: { state?: Finding["states"][string] }) {
  if (!state) return <span className="state-pill unknown">Unknown</span>;
  return <span className={state.enabled ? "state-pill enabled" : "state-pill disabled"}><i />{state.enabled ? "Enabled" : "Disabled"}</span>;
}

function Checkpoint({ number, title, description, status }: { number: string; title: string; description: string; status: string }) {
  return <div className="checkpoint"><span className="checkpoint-number">{number}</span><span className="checkpoint-copy"><strong>{title}</strong><small>{description}</small></span><span className={`checkpoint-status ${status.toLowerCase()}`}>{status}</span></div>;
}

function ActivityItem({ approval }: { approval: ApprovalEvent }) {
  return <div className="activity-item"><span className="activity-mark">✓</span><span><strong>{gateLabels[approval.gate]} approved</strong><small>{approval.findingName ?? "Audit"} · by {approval.actor}</small></span><time>{formatTime(approval.createdAt)}</time></div>;
}

function FindingDetail({ finding, audit, approvals, actor, rationale, setActor, setRationale, onApprove }: {
  finding: Finding;
  audit: AuditRun;
  approvals: ApprovalEvent[];
  actor: string;
  rationale: string;
  setActor: (value: string) => void;
  setRationale: (value: string) => void;
  onApprove: (gate: ApprovalGate, finding: Finding | null) => void;
}) {
  const codeApproved = approvals.some((approval) => approval.gate === "code_cleanup" && approval.findingName === finding.name && approval.decision === "approved");
  const eligible = finding.classification === "OBSOLETE_FULL_ROLLOUT" || finding.classification === "OBSOLETE_RETIRED";
  return <section className="panel detail-panel"><div className="panel-heading"><div><div className="eyebrow">FLAG REVIEW</div><h2>{finding.name}</h2><p>{finding.description}</p></div><StatusBadge value={finding.classification} /></div>
    <div className="detail-grid"><div><span className="detail-label">Recommendation</span><strong>{finding.rationale}</strong></div><div><span className="detail-label">Age</span><strong>{finding.ageDays} days</strong></div><div><span className="detail-label">Dynamic lookup</span><strong>{finding.dynamicReference ? "Detected — review required" : "Not detected"}</strong></div></div>
    <div className="detail-environments"><span className="detail-label">Environment evidence</span>{audit.environments.map((environment) => <div key={environment}><span>{environment}</span><EnvironmentStateCell state={finding.states[environment]} /><span className="override-count">{(finding.states[environment]?.segmentOverrides ?? 0) + (finding.states[environment]?.identityOverrides ?? 0)} overrides</span></div>)}</div>
    <div className="reference-columns"><div><span className="detail-label">Source references</span>{finding.sourceReferences.length ? finding.sourceReferences.map((ref) => <code key={ref}>{ref}</code>) : <small>No source references supplied by this audit.</small>}</div><div><span className="detail-label">Test references</span>{finding.testReferences.length ? finding.testReferences.map((ref) => <code key={ref}>{ref}</code>) : <small>No test references supplied by this audit.</small>}</div></div>
    <div className="approval-form"><div><label htmlFor="approval-actor">Approver name</label><input id="approval-actor" value={actor} onChange={(event) => setActor(event.target.value)} placeholder="Your name" maxLength={120} /><label htmlFor="approval-rationale">Decision note <span>optional</span></label><input id="approval-rationale" value={rationale} onChange={(event) => setRationale(event.target.value)} placeholder="Add context for the audit trail" maxLength={1000} /></div>
      <div className="approval-actions">{eligible ? <button className="button button-primary" disabled={codeApproved} onClick={() => onApprove("code_cleanup", finding)}>{codeApproved ? "Code cleanup approved" : "Approve code cleanup"}</button> : <span className="approval-hold">This flag is not eligible for cleanup approval.</span>}</div>
    </div>
    <div className="safety-note"><span>ⓘ</span><span><strong>No code, PR, or Flagsmith changes are made here.</strong> This console records approval decisions only. Run code cleanup and Flagsmith archive actions separately after review.</span></div>
  </section>;
}

function ApprovalsPage({ audit, approvals, actor, rationale, setActor, setRationale, onApprove }: {
  audit: AuditRun | null;
  approvals: ApprovalEvent[];
  actor: string;
  rationale: string;
  setActor: (value: string) => void;
  setRationale: (value: string) => void;
  onApprove: (gate: ApprovalGate, finding: Finding | null) => void;
}) {
  const candidates = audit?.findings.filter((finding) => finding.classification.startsWith("OBSOLETE_")) ?? [];
  const allCodeApproved = candidates.length > 0 && candidates.every((finding) => approvals.some((approval) => approval.gate === "code_cleanup" && approval.findingName === finding.name && approval.decision === "approved"));
  const prApproved = approvals.some((approval) => approval.gate === "pr_ready" && approval.decision === "approved");
  return <><section className="page-heading"><div><div className="eyebrow">REVIEW WORKFLOW</div><h1>Approvals</h1><p>Human decisions are required at every release checkpoint.</p></div></section>
    {!audit ? <div className="panel empty-state">Run an audit to start the approval workflow.</div> : <>
      <section className="panel approval-board"><div className="panel-heading"><div><h2>Approval gates</h2><p>Approvals apply only to audit <code>{audit.id.slice(0, 8)}</code> and expire when evidence is refreshed.</p></div><span className="secure-tag">No automatic actions</span></div>
        <div className="gate-grid">
          <GateCard number="01" title="Code cleanup" description="Review and approve each evidence-backed obsolete flag." status={allCodeApproved ? "Complete" : "Needs review"}>
            {candidates.length ? <div className="gate-candidates">{candidates.map((finding) => <div key={finding.id}><span>{finding.name}</span><StatusBadge value={finding.classification} />{approvals.some((approval) => approval.gate === "code_cleanup" && approval.findingName === finding.name && approval.decision === "approved") ? <span className="done-tag">Approved</span> : <button className="small-button" onClick={() => onApprove("code_cleanup", finding)}>Review & approve</button>}</div>)}</div> : <small>No candidates are eligible for cleanup approval.</small>}
          </GateCard>
          <GateCard number="02" title="PR ready" description="Record the team's review of the proposed pull request." status={prApproved ? "Complete" : allCodeApproved ? "Ready" : "Locked"}>
            <button className="button button-secondary" disabled={!allCodeApproved || prApproved} onClick={() => onApprove("pr_ready", null)}>{prApproved ? "PR approval recorded" : "Approve PR readiness"}</button>
          </GateCard>
          <GateCard number="03" title="Archive flag" description="Record approval only; no Flagsmith mutation is performed by ReleasePilot." status={approvals.some((approval) => approval.gate === "archive" && approval.decision === "approved") ? "Complete" : prApproved ? "Ready" : "Locked"}>
            <div className="gate-candidates">{candidates.map((finding) => <div key={finding.id}><span>{finding.name}</span>{approvals.some((approval) => approval.gate === "archive" && approval.findingName === finding.name && approval.decision === "approved") ? <span className="done-tag">Approved</span> : <button className="small-button" disabled={!prApproved} onClick={() => onApprove("archive", finding)}>Record archive approval</button>}</div>)}</div>
          </GateCard>
        </div>
        <div className="approval-identity"><label htmlFor="gate-actor">Approver</label><input id="gate-actor" value={actor} onChange={(event) => setActor(event.target.value)} placeholder="Name required to approve" maxLength={120} /><label htmlFor="gate-note">Audit note</label><input id="gate-note" value={rationale} onChange={(event) => setRationale(event.target.value)} placeholder="Optional decision context" maxLength={1000} /></div>
      </section>
      <ApprovalHistory approvals={approvals} />
    </>}
  </>;
}

function GateCard({ number, title, description, status, children }: { number: string; title: string; description: string; status: string; children: ReactNode }) {
  return <article className="gate-card"><div className="gate-card-heading"><span className="checkpoint-number">{number}</span><span className={`checkpoint-status ${status.toLowerCase().replace(" ", "-")}`}>{status}</span></div><h3>{title}</h3><p>{description}</p><div className="gate-card-actions">{children}</div></article>;
}

function ApprovalHistory({ approvals }: { approvals: ApprovalEvent[] }) {
  return <section className="panel history-panel"><div className="panel-heading"><div><h2>Decision history</h2><p>Append-only approval events for this audit.</p></div></div>{approvals.length ? <div className="history-table-wrap"><table><thead><tr><th>GATE</th><th>FLAG / AUDIT</th><th>DECISION</th><th>APPROVER</th><th>TIME</th></tr></thead><tbody>{[...approvals].reverse().map((approval) => <tr key={approval.id}><td>{gateLabels[approval.gate]}</td><td>{approval.findingName ?? "All candidates"}</td><td><span className="decision-approved">{approval.decision}</span></td><td>{approval.actor}</td><td>{formatTime(approval.createdAt)}</td></tr>)}</tbody></table></div> : <div className="empty-state">No decisions recorded for this audit yet.</div>}</section>;
}

function HistoryPage({ audits, currentId, onSelect }: { audits: AuditRun[]; currentId: string; onSelect: (id: string) => void }) {
  return <><section className="page-heading"><div><div className="eyebrow">AUDIT TRAIL</div><h1>Audit history</h1><p>Past evidence snapshots and their review state.</p></div></section><section className="panel history-panel"><div className="panel-heading"><div><h2>Audit runs</h2><p>Approvals are bound to an individual audit snapshot.</p></div></div>{audits.length ? <div className="history-table-wrap"><table><thead><tr><th>PROJECT</th><th>SOURCE</th><th>FLAGS</th><th>ENVIRONMENTS</th><th>RUN DATE</th><th /></tr></thead><tbody>{audits.map((item) => <tr key={item.id} className={item.id === currentId ? "selected-row" : ""}><td><strong>{item.projectName}</strong></td><td>{item.source === "fixture" ? "Demo fixture" : "Flagsmith"}</td><td>{item.findings.length}</td><td>{item.environments.join(", ")}</td><td>{formatTime(item.createdAt)}</td><td><button className="small-button" onClick={() => onSelect(item.id)}>{item.id === currentId ? "Current" : "View audit"}</button></td></tr>)}</tbody></table></div> : <div className="empty-state">No audits have been run yet.</div>}</section></>;
}

export default App;
