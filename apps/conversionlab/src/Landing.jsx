import React, { useEffect, useState } from 'react';
import { configured, loadVariation, trackCta, newVisitor } from './lib/experiment.js';

const HERO = {
  control: { h1: 'Landing Page A/B Testing Platform', sub: 'Create page variations, split your traffic and measure conversions in one place.', cta: 'Sign Up' },
  benefit: { h1: 'Turn More Visitors Into Customers — Without Guessing', sub: 'Ship two versions, let real visitors vote with their clicks, and roll out the winner with confidence.', cta: 'Start Winning Free' },
};
const FEATURES = [['Real traffic splits', 'Every visitor is assigned a stable identity and one variation.'], ['Honest statistics', 'Win probability and credible intervals computed by Flagsmith.'], ['Roll out the winner', 'End the experiment and serve the best variation to everyone.']];

export default function Landing() {
  const [s, setS] = useState({ state: 'loading' });
  const [clicked, setClicked] = useState(false);
  useEffect(() => {
    if (!configured) return setS({ state: 'unconfigured' });
    loadVariation().then(r => setS({ state: r.variant && HERO[r.variant] ? 'ready' : 'unknown', ...r })).catch(e => setS({ state: 'error', msg: String(e) }));
  }, []);
  const hero = HERO[s.variant];

  return (
    <div className="min-h-screen text-slate-100">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <span className="text-lg font-bold">Conversion<span className="text-indigo-400">Lab</span></span>
        <a href="#/dashboard" className="rounded-lg border border-white/15 px-4 py-2 text-sm hover:bg-white/10">Dashboard →</a>
      </nav>
      <header className="bg-[radial-gradient(60%_50%_at_50%_0%,rgba(99,102,241,.35),transparent)] px-6 pb-24 pt-16 text-center">
        {s.state === 'loading' && <p className="text-slate-400">Loading…</p>}
        {s.state === 'unconfigured' && <Notice>Set <code>VITE_FLAGSMITH_ENVIRONMENT_KEY</code> in <code>.env</code> and restart (see README). No variation is shown until a real Flagsmith flag is served.</Notice>}
        {s.state === 'error' && <Notice>Flagsmith failed to load: {s.msg}</Notice>}
        {s.state === 'unknown' && <Notice>Flag <code>hero_variation</code> returned {JSON.stringify(s.variant)}; expected <code>control</code> or <code>benefit</code>. Run the setup script.</Notice>}
        {s.state === 'ready' && (
          <div className="rise mx-auto max-w-3xl">
            <h1 className="text-4xl font-extrabold leading-tight sm:text-6xl">{hero.h1}</h1>
            <p className="mx-auto mt-6 max-w-xl text-lg text-slate-300">{hero.sub}</p>
            <button onClick={() => { trackCta(s.identity, s.variant); setClicked(true); }}
              className="mt-10 rounded-xl bg-indigo-500 px-8 py-4 font-semibold shadow-lg shadow-indigo-500/30 transition hover:-translate-y-0.5 hover:bg-indigo-400 active:translate-y-0">
              {clicked ? 'Thanks — conversion recorded ✓' : hero.cta}
            </button>
            <p className="mt-6 text-xs text-slate-500">You are <b className="text-slate-300">{s.identity.slice(0, 16)}…</b> · variation <b className="text-indigo-300">{s.variant}</b> · <button onClick={newVisitor} className="underline">simulate a new visitor</button></p>
          </div>)}
      </header>
      <section className="bg-slate-50 px-6 py-20 text-slate-900">
        <div className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-3">
          {FEATURES.map(([t, d]) => <div key={t} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><h3 className="font-semibold">{t}</h3><p className="mt-2 text-sm text-slate-600">{d}</p></div>)}
        </div>
      </section>
    </div>
  );
}
const Notice = ({ children }) => <div className="mx-auto max-w-xl rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-200">{children}</div>;
