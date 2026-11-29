import { config, redact } from './config.js';

export class FlagsmithError extends Error {
  constructor(public status: number, message: string, public body?: unknown) { super(message); }
}

type Query = Record<string, string | number | undefined>;

async function request<T>(method: string, path: string, opts: { query?: Query; body?: unknown } = {}): Promise<T> {
  if (!config.flagsmithKey) throw new FlagsmithError(0, 'FLAGSMITH_API_KEY is not configured on the server.');
  const url = new URL(config.flagsmithApi + path);
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: {
        Authorization: `${config.flagsmithAuthScheme} ${config.flagsmithKey}`,
        'Content-Type': 'application/json', Accept: 'application/json',
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch (err) {
    throw new FlagsmithError(0, redact(`Network error calling Flagsmith: ${(err as Error).message}`));
  }
  const text = await res.text();
  let data: unknown = text;
  try { data = text ? JSON.parse(text) : null; } catch { /* non-JSON body */ }
  if (!res.ok) {
    throw new FlagsmithError(res.status, redact(`Flagsmith ${method} ${path} failed with HTTP ${res.status}: ${text.slice(0, 500)}`), data);
  }
  return data as T;
}

const rows = <T>(d: any): T[] => (Array.isArray(d) ? d : d?.results ?? []);

export interface Project { id: number; name: string; organisation: number }
export interface Environment { id: number; name: string; api_key: string; project: number }
export interface Feature {
  id: number; name: string; description?: string | null; type: 'STANDARD' | 'MULTIVARIATE';
  default_enabled: boolean; initial_value?: string | null; project: number;
  multivariate_options?: { id: number; string_value?: string; default_percentage_allocation?: number }[];
}
export interface MvValue { id?: number; multivariate_feature_option: number; percentage_allocation: number }
export interface FeatureState {
  id: number; feature: number; enabled: boolean; feature_state_value: unknown;
  multivariate_feature_state_values?: MvValue[];
}

export const flagsmith = {
  listProjects: async () => rows<Project>(await request('GET', '/projects/')),
  listEnvironments: async (project: number) => rows<Environment>(await request('GET', '/environments/', { query: { project } })),
  listFeatures: async (project: number) =>
    rows<Feature>(await request('GET', `/projects/${project}/features/`, { query: { page_size: 100 } })),
  async findFeature(project: number, name: string) {
    const hits = rows<Feature>(await request('GET', `/projects/${project}/features/`, { query: { search: name, page_size: 100 } }));
    return hits.find((f) => f.name === name) ?? null;
  },
  createFeature: (project: number, body: Record<string, unknown>) =>
    request<Feature>('POST', `/projects/${project}/features/`, { body }),
  listFeatureStates: async (envApiKey: string) =>
    rows<FeatureState>(await request('GET', `/environments/${envApiKey}/featurestates/`, { query: { page_size: 100 } })),
  async getFeatureState(envApiKey: string, featureId: number) {
    const list = rows<FeatureState>(await request('GET', `/environments/${envApiKey}/featurestates/`, { query: { feature: featureId } }));
    return list.find((s) => s.feature === featureId) ?? null;
  },
  updateFeatureState: (envApiKey: string, stateId: number, patch: Record<string, unknown>) =>
    request<FeatureState>('PATCH', `/environments/${envApiKey}/featurestates/${stateId}/`, { body: patch }),
  evaluationData: (project: number, featureId: number, environmentId: number, period = 30) =>
    request<unknown>('GET', `/projects/${project}/features/${featureId}/evaluation-data/`,
      { query: { environment_id: environmentId, period } }),
};

/** Rollout percentage = allocation of the first multivariate option (the "treatment"). */
export function rolloutOf(state: FeatureState | null | undefined): number | null {
  const v = state?.multivariate_feature_state_values;
  return v && v.length ? v[0].percentage_allocation : null;
}
