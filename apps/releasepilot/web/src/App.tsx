import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, type Approval, type AuditRow, type Env, type Flag, type TraceItem } from './api';

const STAGES = [0, 5, 10, 25, 50, 100];
const WRITE_TOOLS = ['create_feature_flag', 'update_feature_flag', 'configure_rollout'];
const fmt = (v: unknown) => (v === null || v === undefined ? 'none' : typeof v === 'object' ? JSON.stringify(v) : String(v));
const when = (iso: string) => new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });

function railPos(pct: number) {
  const i = Math.max(0, STAGES.findLastIndex((s) => s <= pct));
  if (i >= STAGES.length - 1) return 100;
  return ((i + (pct - STAGES[i]) / (STAGES[i + 1] - STAGES[i])) / (STAGES.length - 1)) * 100;
}

export default function App() {
  const [health, setHealth] = useState<any>(null);
  const [projects, setProjects] = useState<{ id: number; name: string }[]>([]);
  const [project, setProject] = useState<number | null>(null);
  const [envs, setEnvs] = useState<Env[]>([]);
  const [flags, setFlags] = useState<Record<number, Flag[]>>({});
  const [selEnv, setSelEnv] = useState<number | null>(null);
  const [tab, setTab] = useState<'inventory' | 'experiments' | 'history'>('inventory');
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadMeta = useCallback(async () => {
    try { setApprovals(await api('/approvals')); setAudit(await api('/audit')); } catch (e) { setError((e as Error).message); }
  }, []);
  const loadFlags = useCallback(async (pid: number, list: Env[]) => {
    try {
      const entries = await Promise.all(list.map(async (e) => [e.id, await api<Flag[]>(`/projects/${pid}/environments/${e.id}/flags`)] as const));
      setFlags(Object.fromEntries(entries)); setError(null);
    } catch (e) { setError((e as Error).message); }
  }, []);
  const refresh = useCallback(async () => { await loadMeta(); if (project) await loadFlags(project, envs); }, [loadMeta, loadFlags, project, envs]);

  useEffect(() => {
    api('/health').then(setHealth).catch((e) => setError(e.message));
    api<{ id: number; name: string }[]>('/projects').then((p) => { setProjects(p); if (p[0]) setProject(p[0].id); }).catch((e) => setError(e.message));
    loadMeta();
  }, [loadMeta]);
  useEffect(() => {
    if (!project) return;
    api<Env[]>(`/projects/${project}/environments`).then((e) => {
      setEnvs(e); setSelEnv((e.find((x) => !x.is_production) ?? e[0])?.id ?? null); loadFlags(project, e);
    }).catch((e) => setError(e.message));
  }, [project, loadFlags]);

  const pending = approvals.filter((a) => a.status === 'pending');
  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3 border-b border-line bg-sheet">
        <h1 className="font-display text-xl font-bold tracking-tight">ReleasePilot</h1>
        <label className="flex items-center gap-2 text-sm text-mute">Project
          <select className="rounded border border-line bg-white px-2 py-1 text-ink" value={project ?? ''} onChange={(e) => setProject(+e.target.value)}>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select></label>
        <div className="ml-auto flex gap-2 text-xs">
          <Chip ok={health?.flagsmithConfigured} label={health?.flagsmithConfigured ? 'Flagsmith connected' : 'Flagsmith key missing'} />
          <Chip ok={health?.cohereConfigured} label={health?.cohereConfigured ? `Cohere: ${health.model}` : 'Cohere key missing'} />
        </div>
      </header>
      {error && <div role="alert" className="bg-prod/10 text-prod px-5 py-2 text-sm border-b border-prod/30">{error}</div>}
      <main className="flex-1 grid lg:grid-cols-[minmax(340px,430px)_1fr] min-h-0">
        <Chat pending={pending} onChange={refresh} />
        <section className="min-h-0 overflow-y-auto p-5 space-y-5">
          <Pipeline envs={envs} flags={flags} />
          <div>
            <div role="tablist" className="flex items-center gap-1 border-b border-line mb-3">
              {(['inventory', 'experiments', 'history'] as const).map((t) => (
                <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                  className={`px-3 py-2 text-sm font-medium -mb-px border-b-2 ${tab === t ? 'border-agent text-ink' : 'border-transparent text-mute hover:text-ink'}`}>
                  {{ inventory: 'Flag inventory', experiments: 'Experiment analytics', history: 'Execution history' }[t]}</button>))}
              {tab !== 'history' && (
                <select aria-label="Environment" className="ml-auto mb-1 rounded border border-line bg-white px-2 py-1 text-sm" value={selEnv ?? ''} onChange={(e) => setSelEnv(+e.target.value)}>
                  {envs.map((e) => <option key={e.id} value={e.id}>{e.name}{e.is_production ? ' (production)' : ''}</option>)}
                </select>)}
            </div>
            {tab === 'inventory' && <Inventory flags={selEnv ? flags[selEnv] : undefined} />}
            {tab === 'experiments' && project && selEnv && <Experiments project={project} env={selEnv} flags={flags[selEnv] ?? []} />}
            {tab === 'history' && <History audit={audit} approvals={approvals} />}
          </div>
        </section>
      </main>
    </div>
  );
}

const Chip = ({ ok, label }: { ok?: boolean; label: string }) => (
  <span className={`rounded-full px-2.5 py-1 border ${ok ? 'border-ok/40 text-ok' : 'border-prod/40 text-prod'}`}>{label}</span>);

function Chat({ pending, onChange }: { pending: Approval[]; onChange: () => void }) {
  const [msgs, setMsgs] = useState<{ role: 'user' | 'agent'; text: string; trace?: TraceItem[]; error?: boolean }[]>([]);
  const [input, setInput] = useState(''); const [busy, setBusy] = useState(false);
  const conv = useRef(crypto.randomUUID()); const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs, pending.length]);
  const send = async (text: string) => {
    if (!text.trim() || busy) return;
    setMsgs((m) => [...m, { role: 'user', text }]); setInput(''); setBusy(true);
    try {
      const r = await api<{ reply: string; trace: TraceItem[] }>('/chat', { method: 'POST', body: { conversationId: conv.current, message: text } });
      setMsgs((m) => [...m, { role: 'agent', text: r.reply, trace: r.trace }]);
    } catch (e) { setMsgs((m) => [...m, { role: 'agent', text: (e as Error).message, error: true }]); }
    setBusy(false); onChange();
  };
  const example = 'Roll out the new_dashboard flag to 20% of users in staging, then show me how it is doing and whether to increase the rollout.';
  return (
    <aside className="flex flex-col min-h-[70vh] lg:min-h-0 border-r border-line bg-sheet">
      <div className="flex-1 overflow-y-auto p-4 space-y-4" aria-live="polite">
        {!msgs.length && (
          <div className="text-sm text-mute space-y-3">
            <p>Describe a release in plain language. The agent reads from Flagsmith right away, and proposes every change for your approval.</p>
            <button onClick={() => setInput(example)} className="text-left rounded border border-line bg-white p-3 text-ink hover:border-agent">{example}</button>
          </div>)}
        {msgs.map((m, i) => m.role === 'user'
          ? <div key={i} className="ml-8 rounded-lg bg-ink text-white px-3 py-2 text-sm whitespace-pre-wrap">{m.text}</div>
          : <div key={i} className="space-y-2">
              {m.trace?.map((t, j) => <TraceChip key={j} t={t} />)}
              <p className={`text-sm whitespace-pre-wrap leading-relaxed ${m.error ? 'text-prod' : ''}`}>{m.text}</p>
            </div>)}
        {busy && <p className="text-sm text-mute">Working with Flagsmith…</p>}
        <div ref={end} />
      </div>
      {pending.length > 0 && (
        <div className="border-t border-line bg-board/60 p-3 space-y-3 max-h-[45%] overflow-y-auto">
          <h2 className="font-display text-sm font-bold">Needs your approval ({pending.length})</h2>
          {pending.map((a) => <ApprovalCard key={a.id} a={a} onDone={onChange} />)}
        </div>)}
      <form className="border-t border-line p-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <textarea aria-label="Release request" rows={2} value={input} onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }}
          placeholder="e.g. Move new_dashboard to 50% in production" className="flex-1 resize-none rounded border border-line bg-white px-3 py-2 text-sm" />
        <button disabled={busy || !input.trim()} className="self-end rounded bg-agent px-4 py-2 text-sm font-medium text-white disabled:opacity-40">Send</button>
      </form>
    </aside>
  );
}

function TraceChip({ t }: { t: TraceItem }) {
  const kind = WRITE_TOOLS.includes(t.tool) ? 'proposed' : t.tool === 'recommend_release_action' ? 'recommendation' : 'read';
  const style = !t.ok ? 'border-prod/40 text-prod' : { proposed: 'border-warn/50 text-warn', recommendation: 'border-agent/50 text-agent', read: 'border-line text-mute' }[kind];
  const label = !t.ok ? 'failed' : { proposed: 'proposed, not executed', recommendation: 'recommendation', read: 'read from Flagsmith' }[kind];
  return <div className={`inline-flex mr-1.5 rounded border px-2 py-0.5 text-xs ${style}`}>{t.tool} · {label}</div>;
}

function ApprovalCard({ a, onDone }: { a: Approval; onDone: () => void }) {
  const [typed, setTyped] = useState(''); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const act = async (kind: 'approve' | 'reject') => {
    setBusy(true); setErr(null);
    try {
      const r: any = await api(`/approvals/${a.id}/${kind}`, { method: 'POST', body: { confirmEnvironment: typed } });
      if (kind === 'approve' && r.ok === false) setErr(r.error);
      onDone();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const canApprove = !a.is_production || typed === a.environment_name;
  return (
    <div className={`rounded border bg-white p-3 text-sm space-y-2 ${a.is_production ? 'border-prod' : 'border-line'}`}>
      <div className="flex items-center gap-2"><span className={`rounded px-1.5 py-0.5 text-xs text-white ${a.is_production ? 'bg-prod' : 'bg-stage'}`}>{a.environment_name ?? 'project'}</span>
        <span className="font-medium">{a.plan.summary}</span></div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-xs text-mute">
        <dt>Now</dt><dd className="text-ink break-all">{fmt(a.plan.before)}</dd><dt>After</dt><dd className="text-ink break-all">{fmt(a.plan.after)}</dd></dl>
      {a.plan.warnings.map((w, i) => <p key={i} className="text-xs text-warn">{w}</p>)}
      {a.is_production && <input aria-label={`Type ${a.environment_name} to confirm`} value={typed} onChange={(e) => setTyped(e.target.value)}
        placeholder={`Type "${a.environment_name}" to confirm`} className="w-full rounded border border-line px-2 py-1 text-xs" />}
      {err && <p role="alert" className="text-xs text-prod">{err}</p>}
      <div className="flex gap-2">
        <button disabled={busy || !canApprove} onClick={() => act('approve')} className="rounded bg-ink px-3 py-1 text-xs font-medium text-white disabled:opacity-40">Approve and execute</button>
        <button disabled={busy} onClick={() => act('reject')} className="rounded border border-line px-3 py-1 text-xs">Reject</button></div>
    </div>);
}

function Pipeline({ envs, flags }: { envs: Env[]; flags: Record<number, Flag[]> }) {
  const ordered = [...envs].sort((a, b) => +a.is_production - +b.is_production);
  const names = useMemo(() => [...new Set(Object.values(flags).flat().filter((f) => f.rollout_percentage !== null).map((f) => f.name))], [flags]);
  return (
    <div className="rounded-lg border border-line bg-sheet p-4">
      <h2 className="font-display text-base font-bold mb-3">Release pipeline</h2>
      {!names.length ? <p className="text-sm text-mute">No percentage rollouts yet. Ask the agent to create a multivariate flag and roll it out.</p> : (
        <div className="space-y-4">
          <div className="grid grid-cols-[minmax(90px,150px)_1fr] gap-x-3 text-xs text-mute">
            <span /><div className="relative h-4">{STAGES.map((s, i) => <span key={s} className="absolute -translate-x-1/2" style={{ left: `${(i / 5) * 100}%` }}>{s}%</span>)}</div></div>
          {names.map((n) => (
            <div key={n} className="grid grid-cols-[minmax(90px,150px)_1fr] gap-x-3 gap-y-1.5 items-center">
              <span className="row-span-4 self-start text-sm font-medium break-all">{n}</span>
              {ordered.map((e) => {
                const f = flags[e.id]?.find((x) => x.name === n); const pct = f?.rollout_percentage;
                const colour = e.is_production ? 'bg-prod' : 'bg-stage';
                return (
                  <div key={e.id} className="flex items-center gap-2">
                    <div className="relative h-2.5 flex-1 rounded-full bg-board" role="img" aria-label={`${n} in ${e.name}: ${pct ?? 'not set'}%`}>
                      {STAGES.slice(1, -1).map((s) => <span key={s} className="absolute top-0 h-full w-px bg-line" style={{ left: `${railPos(s)}%` }} />)}
                      {pct != null && <><div className={`h-full rounded-full ${colour} ${f?.enabled ? '' : 'opacity-40'}`} style={{ width: `${railPos(pct)}%` }} />
                        <span className={`absolute -top-1 h-4.5 w-4.5 -translate-x-1/2 rounded-full border-2 border-white ${colour}`} style={{ left: `${railPos(pct)}%`, width: 18, height: 18 }} /></>}
                    </div>
                    <span className="w-28 text-xs text-mute">{e.name} {pct != null ? <b className="text-ink">{pct}%</b> : '–'}{pct != null && !f?.enabled ? ' (off)' : ''}</span>
                  </div>);
              })}
            </div>))}
        </div>)}
    </div>);
}

function Inventory({ flags }: { flags?: Flag[] }) {
  if (!flags) return <p className="text-sm text-mute">Loading flags from Flagsmith…</p>;
  if (!flags.length) return <p className="text-sm text-mute">This project has no flags. Ask the agent to create one.</p>;
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-sheet">
      <table className="w-full text-sm"><thead className="text-left text-mute"><tr><th className="p-2.5 font-medium">Flag</th><th className="p-2.5 font-medium">Type</th><th className="p-2.5 font-medium">State</th><th className="p-2.5 font-medium">Rollout</th><th className="p-2.5 font-medium">Value</th></tr></thead>
        <tbody>{flags.map((f) => (
          <tr key={f.name} className="border-t border-line">
            <td className="p-2.5 font-medium">{f.name}{f.description && <div className="text-xs font-normal text-mute">{f.description}</div>}</td>
            <td className="p-2.5 text-mute">{f.type.toLowerCase()}</td>
            <td className="p-2.5">{f.enabled === null ? '–' : f.enabled ? <span className="text-ok">On</span> : <span className="text-mute">Off</span>}</td>
            <td className="p-2.5">{f.rollout_percentage != null ? `${f.rollout_percentage}%` : '–'}</td>
            <td className="p-2.5 text-mute break-all">{f.value == null || f.value === '' ? '–' : String(f.value)}</td></tr>))}</tbody></table>
    </div>);
}

function Experiments({ project, env, flags }: { project: number; env: number; flags: Flag[] }) {
  const [name, setName] = useState(''); const [data, setData] = useState<any>(null); const [err, setErr] = useState<string | null>(null); const [loading, setLoading] = useState(false);
  useEffect(() => { setName(''); setData(null); setErr(null); }, [env]);
  const load = async (n: string) => {
    setName(n); setData(null); setErr(null); if (!n) return; setLoading(true);
    try { setData(await api(`/projects/${project}/environments/${env}/experiments/${encodeURIComponent(n)}`)); } catch (e) { setErr((e as Error).message); }
    setLoading(false);
  };
  const rows: { day: string; count: number }[] = Array.isArray(data?.evaluation_data) ? data.evaluation_data : [];
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="rounded-lg border border-line bg-sheet p-4 space-y-3 text-sm">
      <select aria-label="Flag" value={name} onChange={(e) => load(e.target.value)} className="rounded border border-line bg-white px-2 py-1">
        <option value="">Choose a flag…</option>{flags.map((f) => <option key={f.name}>{f.name}</option>)}</select>
      {loading && <p className="text-mute">Fetching from Flagsmith…</p>}
      {err && <p role="alert" className="text-prod">{err}</p>}
      {data && <>
        <p>Rollout in {data.environment}: <b>{data.rollout_percentage ?? 'not a percentage rollout'}{data.rollout_percentage != null && '%'}</b>
          {' · '}Evaluations, last 30 days: <b>{data.total_evaluations_30d ?? 'unavailable'}</b></p>
        {data.evaluation_error && <p className="text-warn">Flagsmith returned an error for evaluation data: {data.evaluation_error}</p>}
        {rows.length > 0 && <div className="flex h-24 items-end gap-0.5" role="img" aria-label="Daily flag evaluations">
          {rows.map((r) => <div key={r.day} title={`${r.day}: ${r.count}`} className="flex-1 rounded-t bg-agent/70" style={{ height: `${(r.count / max) * 100}%` }} />)}</div>}
        <ul className="list-disc pl-5 text-xs text-mute">{data.limitations.map((l: string) => <li key={l}>{l}</li>)}</ul></>}
    </div>);
}

const BADGE: Record<string, [string, string]> = {
  executed: ['Executed', 'text-ok border-ok/40'], execution_failed: ['Failed', 'text-prod border-prod/40'], approval_requested: ['Proposed', 'text-warn border-warn/40'],
  approved: ['Approved', 'text-ink border-line'], rejected: ['Rejected', 'text-mute border-line'], recommendation: ['Recommendation', 'text-agent border-agent/40'], tool_call: ['Read', 'text-mute border-line'],
};
function History({ audit }: { audit: AuditRow[]; approvals: Approval[] }) {
  if (!audit.length) return <p className="text-sm text-mute">No actions yet. Every tool call, proposal, approval and result is recorded here.</p>;
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-sheet">
      <table className="w-full text-sm"><thead className="text-left text-mute"><tr>{['Time', 'Kind', 'Tool', 'Target', 'Previous', 'New', 'Result'].map((h) => <th key={h} className="p-2.5 font-medium">{h}</th>)}</tr></thead>
        <tbody>{audit.map((r) => { const [l, c] = BADGE[r.type] ?? [r.type, 'border-line']; return (
          <tr key={r.id} className="border-t border-line align-top">
            <td className="p-2.5 whitespace-nowrap text-mute">{when(r.ts)}</td>
            <td className="p-2.5"><span className={`rounded border px-1.5 py-0.5 text-xs ${c}`}>{l}</span></td>
            <td className="p-2.5">{r.tool ?? '–'}</td>
            <td className="p-2.5">{[r.feature, r.environment].filter(Boolean).join(' · ') || '–'}</td>
            <td className="p-2.5 text-xs break-all text-mute">{r.previous ? fmt(r.previous) : '–'}</td>
            <td className="p-2.5 text-xs break-all text-mute">{r.next ? fmt(r.next) : '–'}</td>
            <td className={`p-2.5 text-xs ${r.result === 'failure' ? 'text-prod' : r.result === 'success' ? 'text-ok' : 'text-mute'}`}>{r.result}{r.result === 'failure' && r.detail ? `: ${r.detail}` : ''}</td></tr>); })}</tbody></table>
    </div>);
}
