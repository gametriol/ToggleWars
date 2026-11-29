import { Flagsmith } from '@flagsmith/nodejs';

// Simulated visitor behaviour (INPUT to the simulation, not a result).
// Flagsmith computes the actual results from the events we send.
const RATES = { control: Number(process.env.SIM_RATE_CONTROL ?? 0.08), benefit: Number(process.env.SIM_RATE_BENEFIT ?? 0.13) };

export async function runTraffic(n, record) {
  const key = process.env.FLAGSMITH_SERVER_KEY;
  if (!key) throw new Error('FLAGSMITH_SERVER_KEY is not set (server-side environment key).');
  const flagName = process.env.EXPERIMENT_FLAG || 'hero_variation';
  const flagsmith = new Flagsmith({ environmentKey: key, enableEvents: true });
  const batch = 'sim_' + Date.now().toString(36);
  let next = 0, converted = 0;
  const worker = async () => {
    while (next < n) {
      const id = `${batch}_${next++}`;
      const flag = await flagsmith.getExperimentFlag(flagName, id); // records the exposure
      const variant = flag.value;
      record('exposure', id, variant);
      if (Math.random() < (RATES[variant] ?? 0)) {
        flagsmith.trackEvent('cta_click', { identifier: id });
        record('conversion', id);
        converted++;
      }
    }
  };
  await Promise.all(Array.from({ length: 10 }, worker));
  await flagsmith.close(); // flush buffered events before returning
  return { users: n, converted, batch };
}
