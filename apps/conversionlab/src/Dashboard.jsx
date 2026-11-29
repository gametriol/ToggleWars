import React, { useCallback, useEffect, useState } from 'react';

const LABEL = { control: 'A · Traditional', benefit: 'B · Benefit-led' };
const COLOR = { control: 'bg-slate-400', benefit: 'bg-indigo-500' };
const api = async (url, method = 'GET', body) => {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const t = await r.text(); const j = t ? JSON.parse(t) : null;
  if (!r.ok) throw new Error(j?.message || j?.error || r.statusText); return j;
};
const flat = (o, p = '') => Object.entries(o ?? {}).flatMap(([k, v]) => v && typeof v === 'object' ? flat(v, p + k + '.') : [[p + k, v]]);
const first = (...values) => values.find(v => v !== undefined && v !== null);
const percent = value => {
  const number = typeof value === 'number' ? value : Number(value);
  if (Number.isFinite(number)) return `${(Math.abs(number) <= 1 ? number * 100 : number).toFixed(1)}%`;
  return value == null ? '—' : String(value);
};
const interval = value => {
  if (Array.isArray(value) && value.length >= 2) return `${percent(value[0])} to ${percent(value[1])}`;
  if (value && typeof value === 'object') {
    const lower = first(value.lower, value.low, value.lower_bound, value.min);
    const upper = first(value.upper, value.high, value.upper_bound, value.max);
    if (lower != null && upper != null) return `${percent(lower)} to ${percent(upper)}`;
  }
  return null;
};
const estimate = value => value && typeof value === 'object' ? first(value.value, value.estimate, value.mean, value.lift) : value;

export default function Dashboard() {
  const [stats, setStats] = useState({});
  const [fs, setFs] = useState(null); const [fsErr, setFsErr] = useState(null);
  const [busy, setBusy] = useState(''); const [msg, setMsg] = useState('');
  const [users, setUsers] = useState(300);

  const poll = useCallback(() => api('/api/stats').then(setStats).catch(() => {}), []);
  const loadResults = () => api('/api/flagsmith/results').then(r => { setFs(r); setFsErr(null); }).catch(e => setFsErr(e.message));
  useEffect(() => { poll(); loadResults(); const t = setInterval(poll, 3000); return () => clearInterval(t); }, [poll]);

  const act = (name, fn) => async () => { setBusy(name); setMsg(''); try { await fn(); } catch (e) { setMsg(e.message); } setBusy(''); poll(); };
  const variants = ['control', 'benefit'];
  const maxRate = Math.max(0.01, ...variants.map(v => stats[v]?.rate ?? 0));
  const best = variants.reduce((a, b) => (stats[b]?.rate ?? 0) > (stats[a]?.rate ?? 0) ? b : a);
  const metric = fs?.payload?.metrics?.[0];
  const metricVariants = metric?.variants ?? {};
  const benefit = metricVariants.benefit ?? {};
  const lift = first(metric?.lift, benefit.lift, metric?.lift_estimate, metric?.delta);
  const winProbability = first(metric?.win_probability, metric?.probability, benefit.win_probability, benefit.probability);
  const liftInterval = first(metric?.lift_interval, benefit.lift_interval, lift?.interval);
  const probabilityInterval = first(metric?.probability_interval, metric?.win_probability_interval, benefit.probability_interval, benefit.win_probability_interval, benefit.interval, metric?.interval, winProbability?.interval);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <span className="text-lg font-bold">Conversion<span className="text-indigo-400">Lab</span> <span className="ml-2 text-sm font-normal text-slate-500">Experiment dashboard</span></span>
        <a href="#/" className="rounded-lg border border-white/15 px-4 py-2 text-sm hover:bg-white/10">← Landing page</a>
      </header>
      <main className="mx-auto grid max-w-6xl gap-6 px-6 pb-16 lg:grid-cols-3">
        <section className="rise lg:col-span-2 grid gap-4 sm:grid-cols-2">
          {variants.map(v => { const s = stats[v] ?? { visitors: 0, conversions: 0, rate: 0 }; return (
            <div key={v} className="rounded-2xl border border-white/10 bg-white/5 p-5">
              <div className="flex items-center justify-between"><h3 className="font-semibold">{LABEL[v]}</h3>{s.visitors > 0 && best === v && <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs text-emerald-300">leading</span>}</div>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                <Stat k="Visitors" v={s.visitors} /><Stat k="Conversions" v={s.conversions} /><Stat k="Rate" v={(s.rate * 100).toFixed(1) + '%'} />
              </dl>
              <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full transition-all duration-700 ${COLOR[v]}`} style={{ width: `${(s.rate / maxRate) * 100}%` }} /></div>
            </div>); })}
          <p className="sm:col-span-2 text-xs text-slate-500">Local mirror of events sent to Flagsmith (updates every 3s). Statistical results below come from Flagsmith only.</p>
        </section>

        <aside className="rise rounded-2xl border border-white/10 bg-white/5 p-5">
          <h3 className="font-semibold">Traffic generator</h3>
          <p className="mt-1 text-sm text-slate-400">Each simulated user gets a unique identity, is exposed via the Flagsmith SDK, and may click the CTA.</p>
          <input type="number" min="10" max="2000" value={users} onChange={e => setUsers(e.target.value)} className="mt-3 w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2" />
          <button disabled={!!busy} onClick={act('traffic', async () => { const r = await api('/api/traffic', 'POST', { users: Number(users) }); setMsg(`Sent ${r.users} users, ${r.converted} conversions.`); })}
            className="mt-3 w-full rounded-lg bg-indigo-500 py-2 font-medium hover:bg-indigo-400 disabled:opacity-50">{busy === 'traffic' ? 'Sending…' : 'Generate traffic'}</button>
          <button disabled={!!busy} onClick={act('reset', () => api('/api/reset', 'POST'))} className="mt-2 w-full rounded-lg border border-white/15 py-2 text-sm hover:bg-white/10">Reset local counters</button>
          {msg && <p className="mt-3 break-words text-sm text-amber-300">{msg}</p>}
        </aside>

        <section className="rise lg:col-span-3 rounded-2xl border border-white/10 bg-white/5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="font-semibold">Flagsmith experiment results</h3><p className="text-sm text-slate-400">Live from the Flagsmith API. Refresh is limited to once every 5 minutes.</p></div>
            <div className="flex gap-2">
              <button onClick={loadResults} className="rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/10">Reload</button>
              <button disabled={!!busy} onClick={act('refresh', async () => { const result = await api('/api/flagsmith/refresh', 'POST'); setMsg(result?.message || 'Refresh requested.'); await loadResults(); })} className="rounded-lg bg-indigo-500 px-3 py-2 text-sm font-medium hover:bg-indigo-400 disabled:opacity-50">{busy === 'refresh' ? 'Refreshing…' : 'Refresh results'}</button>
            </div>
          </div>
          {fsErr && <pre className="mt-4 whitespace-pre-wrap rounded-lg bg-amber-400/10 p-3 text-sm text-amber-200">{fsErr}</pre>}
          {fs && <div className="mt-4">
          {metric ? <>
            <p className="mb-3 text-sm text-slate-400">{metric.name || metric.metric || metric.key || 'Primary metric'}</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {variants.map(v => {
                const data = metricVariants[v] ?? {};
                const conversions = first(data.conversions, data.conversion_count);
                const rate = first(data.rate, data.conversion_rate, data.conversionRate);
                return <div key={v} className="rounded-xl border border-white/10 bg-slate-900/70 p-4">
                  <h4 className="text-sm font-medium text-slate-300">{v === 'control' ? 'Control' : 'Benefit'}</h4>
                  <p className="mt-2 text-2xl font-bold">{percent(estimate(rate))}</p>
                  <p className="text-xs text-slate-400">conversion rate</p>
                  <p className="mt-3 text-sm text-slate-300">{conversions ?? '—'} conversions <span className="text-slate-500">/</span> {data.n ?? '—'} participants</p>
                </div>;
              })}
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4">
                <h4 className="text-sm font-medium text-slate-300">Lift</h4>
                <p className="mt-2 text-2xl font-bold">{percent(estimate(lift))}</p>
                {interval(liftInterval) && <p className="mt-1 text-xs text-slate-400">Interval: {interval(liftInterval)}</p>}
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4">
                <h4 className="text-sm font-medium text-slate-300">Win probability</h4>
                <p className="mt-2 text-2xl font-bold">{percent(estimate(winProbability))}</p>
                {interval(probabilityInterval) && <p className="mt-1 text-xs text-slate-400">Interval: {interval(probabilityInterval)}</p>}
              </div>
            </div>
          </> : <p className="mb-3 text-sm text-slate-400">Statistical metrics are not available in this response yet.</p>}
          <details className="mt-4 rounded-lg border border-white/10">
            <summary className="cursor-pointer px-3 py-2 text-sm text-slate-300 hover:text-white">View raw Flagsmith API payload</summary>
            <div className="max-h-96 overflow-auto border-t border-white/10">
              <table className="w-full text-left text-sm"><tbody>
                {flat(fs).map(([k, v]) => <tr key={k} className={`border-b border-white/5 ${/win|chance|prob|lift|delta|exposure|interval/i.test(k) ? 'bg-indigo-500/10 font-medium' : ''}`}><td className="px-3 py-1.5 text-slate-400">{k}</td><td className="px-3 py-1.5">{String(v)}</td></tr>)}
              </tbody></table>
            </div>
          </details>
          </div>}
        </section>
      </main>
    </div>
  );
}
const Stat = ({ k, v }) => <div><dd className="text-2xl font-bold">{v}</dd><dt className="text-xs text-slate-400">{k}</dt></div>;
