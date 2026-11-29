import flagsmith from '@flagsmith/flagsmith';

export const FLAG = 'hero_variation';   // multivariate flag: control | benefit
export const EVENT = 'cta_click';       // must match the metric's event name exactly (case-sensitive)
const KEY = import.meta.env.VITE_FLAGSMITH_ENVIRONMENT_KEY;
export const configured = Boolean(KEY);

const post = (type, identity, variant) =>
  fetch('/api/track', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type, identity, variant }) }).catch(() => {});

export function visitorId() {
  let id = localStorage.getItem('cl_visitor');
  if (!id) { id = 'visitor_' + crypto.randomUUID(); localStorage.setItem('cl_visitor', id); }
  return id;
}
export function newVisitor() { localStorage.removeItem('cl_visitor'); location.reload(); }

export async function loadVariation() {
  const identity = visitorId();
  await flagsmith.init({ environmentID: KEY, enableEvents: true });
  await flagsmith.identify(identity);                 // identify BEFORE requesting the experiment flag
  const flag = flagsmith.getExperimentFlag(FLAG);      // evaluates the flag and records the exposure
  addEventListener('pagehide', () => flagsmith.flushEvents());
  const variant = flag?.value ?? null;
  if (variant) post('exposure', identity, variant);
  return { identity, variant };
}
export function trackCta(identity, variant) {
  flagsmith.trackEvent(EVENT);
  flagsmith.flushEvents();
  post('conversion', identity, variant);
}
