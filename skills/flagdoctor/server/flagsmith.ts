import type {
  AuditSnapshot,
  EnvironmentState,
  FeatureInput,
} from "./domain.js";
import type { AppConfig } from "./config.js";

interface FlagsmithEnvironment {
  id: number | string;
  name: string;
}

interface FlagsmithFeature {
  id: number | string;
  name: string;
  type?: string;
  description?: string;
  tags?: Array<string | { name?: string }>;
  created_date?: string;
  is_archived?: boolean;
}

interface FlagsmithFeatureState {
  feature?: { id?: number | string; name?: string; type?: string };
  feature_name?: string;
  feature_id?: number | string;
  enabled?: boolean;
  feature_state_value?: unknown;
  feature_segment_overrides?: unknown[];
  identity_overrides?: unknown[];
  multivariate_feature_state_values?: unknown[];
  updated_at?: string;
}

export class FlagsmithClient {
  private readonly baseUrl: string;
  private readonly baseOrigin: string;
  private readonly apiKey: string;
  private readonly projectId: string;

  constructor(config: AppConfig) {
    if (!config.FLAGSMITH_API_KEY || !config.FLAGSMITH_PROJECT_ID) {
      throw new Error("Flagsmith credentials are not configured.");
    }
    this.baseUrl = config.FLAGSMITH_API_URL.replace(/\/+$/, "");
    this.baseOrigin = new URL(this.baseUrl).origin;
    this.apiKey = config.FLAGSMITH_API_KEY;
    this.projectId = encodeURIComponent(config.FLAGSMITH_PROJECT_ID);
  }

  private async request(path: string): Promise<unknown> {
    const url = path.startsWith("http")
      ? new URL(path)
      : new URL(`${this.baseUrl}${path}`);
    if (url.origin !== this.baseOrigin) {
      throw new Error("Flagsmith pagination returned an unexpected host.");
    }
    const response = await fetch(url, {
      headers: {
        Authorization: `Api-Key ${this.apiKey}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new Error(`Flagsmith request failed with status ${response.status}.`);
    }
    return response.json();
  }

  private async list<T>(path: string): Promise<T[]> {
    const entries: T[] = [];
    let next: string | null = path;
    for (let page = 0; next && page < 100; page += 1) {
      const body = await this.request(next);
      if (Array.isArray(body)) {
        entries.push(...(body as T[]));
        next = null;
      } else if (body && typeof body === "object" && "results" in body) {
        const pageBody = body as { results?: unknown; next?: unknown };
        if (!Array.isArray(pageBody.results)) {
          throw new Error("Unexpected Flagsmith response.");
        }
        entries.push(...(pageBody.results as T[]));
        if (typeof pageBody.next === "string" && pageBody.next.length > 0) {
          next = new URL(pageBody.next, `${this.baseUrl}/`).toString();
        } else {
          next = null;
        }
      } else {
        throw new Error("Unexpected Flagsmith response.");
      }
    }
    if (next) throw new Error("Flagsmith returned too many result pages.");
    return entries;
  }

  async loadSnapshot(): Promise<AuditSnapshot> {
    const projectBody = await this.request(`/projects/${this.projectId}/`);
    const projectName =
      projectBody &&
      typeof projectBody === "object" &&
      "name" in projectBody &&
      typeof projectBody.name === "string"
        ? projectBody.name
        : this.projectId;
    const environments = await this.list<FlagsmithEnvironment>(
      `/environments/?project=${this.projectId}`,
    );
    const features = (await this.list<FlagsmithFeature>(
      `/projects/${this.projectId}/features/`,
    )).filter(
      (feature) => !feature.is_archived,
    );
    const stateEntries = await Promise.all(
      environments.map(async (environment) => ({
        environment,
        states: await this.list<FlagsmithFeatureState>(
          `/environments/${encodeURIComponent(String(environment.id))}/featurestates/`,
        ),
      })),
    );
    const mapped: FeatureInput[] = features.map((feature) => {
      const states: Record<string, EnvironmentState> = {};
      let updatedAt = feature.created_date;
      for (const { environment, states: environmentStates } of stateEntries) {
        const state = environmentStates.find(
          (candidate) =>
            String(candidate.feature?.id ?? candidate.feature_id) ===
              String(feature.id) ||
            candidate.feature?.name === feature.name ||
            candidate.feature_name === feature.name,
        );
        if (!state) continue;
        if (state.updated_at && (!updatedAt || state.updated_at > updatedAt)) {
          updatedAt = state.updated_at;
        }
        states[environment.name] = {
          enabled: Boolean(state.enabled),
          value: state.feature_state_value ?? null,
          segmentOverrides: state.feature_segment_overrides?.length ?? 0,
          identityOverrides: state.identity_overrides?.length ?? 0,
          variants: state.multivariate_feature_state_values?.length ?? 0,
        };
      }
      return {
        id: String(feature.id),
        name: feature.name,
        type: feature.type ?? "STANDARD",
        description: feature.description ?? "",
        tags: (feature.tags ?? []).map((tag) =>
          typeof tag === "string" ? tag : tag.name ?? "",
        ),
        createdAt: feature.created_date ?? new Date(0).toISOString(),
        updatedAt,
        states,
        sourceReferences: [],
        testReferences: [],
        dynamicReference: false,
      };
    });

    return {
      source: "flagsmith",
      projectName,
      environments: environments.map((environment) => environment.name),
      features: mapped,
    };
  }
}
