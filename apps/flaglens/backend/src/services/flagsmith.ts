import axios, { AxiosInstance, AxiosError, AxiosRequestConfig } from 'axios';
import config from '../config';
import {
  Organisation,
  Project,
  Environment,
  Feature,
  FeatureState,
  Flag,
  AuditLog,
  PaginatedResponse,
} from '../types';

function unwrapList<T>(data: T[] | PaginatedResponse<T>): T[] {
  if (Array.isArray(data)) {
    return data;
  }
  if (data && Array.isArray(data.results)) {
    return data.results;
  }
  return [];
}

function unwrapFeatureStateValue(val: unknown): string | number | boolean | null {
  if (val === null || val === undefined) {
    return null;
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if ('string_value' in obj && obj.string_value !== null && obj.string_value !== undefined) {
      return String(obj.string_value);
    }
    if ('integer_value' in obj && obj.integer_value !== null && obj.integer_value !== undefined) {
      return Number(obj.integer_value);
    }
    if ('boolean_value' in obj && obj.boolean_value !== null && obj.boolean_value !== undefined) {
      return Boolean(obj.boolean_value);
    }
    if ('value' in obj) {
      return obj.value as string | number | boolean | null;
    }
  }
  return val as string | number | boolean | null;
}

class FlagsmithService {
  private client: AxiosInstance;
  private baseUrl: string;
  private authScheme: 'Api-Key' | 'Token';
  private rawToken: string;

  constructor() {
    this.baseUrl = config.flagsmithApiUrl.replace(/\/+$/, '');
    const token = config.flagsmithApiToken.trim();

    if (token.startsWith('Token ')) {
      this.authScheme = 'Token';
      this.rawToken = token.slice(6).trim();
    } else if (token.startsWith('Api-Key ')) {
      this.authScheme = 'Api-Key';
      this.rawToken = token.slice(8).trim();
    } else {
      // Flagsmith Organisation API Keys use "Api-Key", User tokens use "Token".
      // We start with Api-Key and auto-fallback to Token on 401 if needed.
      this.authScheme = 'Api-Key';
      this.rawToken = token;
    }

    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 15000,
    });
  }

  private getAuthHeader(): string {
    return `${this.authScheme} ${this.rawToken}`;
  }

  private async requestWithAuthFallback<T>(reqConfig: AxiosRequestConfig): Promise<T> {
    try {
      const response = await this.client.request<T>({
        ...reqConfig,
        headers: {
          ...reqConfig.headers,
          Authorization: this.getAuthHeader(),
        },
      });
      return response.data;
    } catch (error) {
      if (
        error instanceof AxiosError &&
        error.response?.status === 401 &&
        this.rawToken &&
        !config.flagsmithApiToken.startsWith('Token ') &&
        !config.flagsmithApiToken.startsWith('Api-Key ')
      ) {
        const alternateScheme = this.authScheme === 'Api-Key' ? 'Token' : 'Api-Key';
        const response = await this.client.request<T>({
          ...reqConfig,
          headers: {
            ...reqConfig.headers,
            Authorization: `${alternateScheme} ${this.rawToken}`,
          },
        });
        this.authScheme = alternateScheme;
        return response.data;
      }
      throw error;
    }
  }

  private handleError(error: unknown): never {
    if (error instanceof AxiosError) {
      const status = error.response?.status || 500;
      const message =
        error.response?.data?.detail ||
        error.response?.data?.message ||
        error.message ||
        'Flagsmith API request failed';
      const apiError = new Error(message) as Error & { status: number; details: unknown };
      apiError.status = status;
      apiError.details = error.response?.data;
      throw apiError;
    }
    throw error;
  }

  async getOrganisations(): Promise<Organisation[]> {
    try {
      const data = await this.requestWithAuthFallback<Organisation[] | PaginatedResponse<Organisation>>({
        method: 'GET',
        url: '/organisations/',
      });
      return unwrapList(data);
    } catch (error) {
      this.handleError(error);
    }
  }

  async getProjects(): Promise<Project[]> {
    try {
      const data = await this.requestWithAuthFallback<Project[] | PaginatedResponse<Project>>({
        method: 'GET',
        url: '/projects/',
      });
      return unwrapList(data);
    } catch (error) {
      this.handleError(error);
    }
  }

  async getProject(id: number): Promise<Project> {
    try {
      return await this.requestWithAuthFallback<Project>({
        method: 'GET',
        url: `/projects/${id}/`,
      });
    } catch (error) {
      this.handleError(error);
    }
  }

  async getEnvironments(projectId: number): Promise<Environment[]> {
    try {
      const data = await this.requestWithAuthFallback<Environment[] | PaginatedResponse<Environment>>({
        method: 'GET',
        url: '/environments/',
        params: { project: projectId },
      });
      return unwrapList(data);
    } catch (error) {
      this.handleError(error);
    }
  }

  async getFeatures(projectId: number): Promise<Feature[]> {
    try {
      const data = await this.requestWithAuthFallback<Feature[] | PaginatedResponse<Feature>>({
        method: 'GET',
        url: `/projects/${projectId}/features/`,
      });
      return unwrapList(data);
    } catch (error) {
      this.handleError(error);
    }
  }

  async getFlags(envKey: string): Promise<Flag[]> {
    try {
      const response = await this.client.get<Flag[]>('/flags/', {
        headers: {
          'X-Environment-Key': envKey,
        },
      });
      return response.data;
    } catch (error) {
      this.handleError(error);
    }
  }

  async getFeatureStates(envKey: string, projectId: number): Promise<FeatureState[]> {
    try {
      const [rawStatesData, flags] = await Promise.all([
        this.requestWithAuthFallback<unknown[] | PaginatedResponse<unknown>>({
          method: 'GET',
          url: `/environments/${envKey}/featurestates/`,
        }),
        this.getFlags(envKey).catch(() => [] as Flag[]),
      ]);

      const rawStates = unwrapList(rawStatesData as Record<string, unknown>[]);
      const flagByFeatureId = new Map<number, Flag>();
      const flagByStateId = new Map<number, Flag>();
      for (const flag of flags) {
        if (flag.feature?.id) {
          flagByFeatureId.set(flag.feature.id, flag);
        }
        if (flag.id) {
          flagByStateId.set(flag.id, flag);
        }
      }

      // Optionally enrich full Feature descriptions if we can resolve project ID
      let featureMap = new Map<number, Feature>();
      try {
        const envs = await this.getEnvironments(projectId);
        const env = envs.find((e) => e.api_key === envKey);
        if (env) {
          const features = await this.getFeatures(env.project);
          featureMap = new Map(features.map((f) => [f.id, f]));
        }
      } catch {
        // Non-fatal: fallback to flag info
      }

      return rawStates.map((raw) => {
        const state = raw as Record<string, unknown>;
        const stateId = Number(state.id);
        const rawFeature = state.feature;
        let featureObj: Feature;

        if (typeof rawFeature === 'object' && rawFeature !== null) {
          featureObj = rawFeature as Feature;
        } else {
          const featureId = Number(rawFeature);
          const matchedFeature = featureMap.get(featureId);
          const matchedFlag = flagByFeatureId.get(featureId) || flagByStateId.get(stateId);
          featureObj = matchedFeature || {
            id: featureId,
            name: matchedFlag?.feature?.name || `feature_${featureId}`,
            type: matchedFlag?.feature?.type || 'STANDARD',
            description: null,
            initial_value: null,
            default_enabled: false,
            created_date: (state.created_at as string) || new Date().toISOString(),
            project: 0,
            is_archived: false,
            owners: [],
            tags: [],
          };
        }

        return {
          id: stateId,
          feature: featureObj,
          environment: Number(state.environment || 0),
          enabled: Boolean(state.enabled),
          feature_state_value: unwrapFeatureStateValue(state.feature_state_value),
          created_at: (state.created_at as string) || new Date().toISOString(),
          updated_at: (state.updated_at as string) || new Date().toISOString(),
        };
      });
    } catch (error) {
      this.handleError(error);
    }
  }

  async updateFeatureState(
    envKey: string,
    featureStateId: number,
    data: { enabled?: boolean; feature_state_value?: string | number | boolean | null }
  ): Promise<FeatureState> {
    try {
      const payload: Record<string, unknown> = {};
      if (data.enabled !== undefined) {
        payload.enabled = data.enabled;
      }
      if (data.feature_state_value !== undefined) {
        payload.feature_state_value = data.feature_state_value;
      }

      let updated: Record<string, unknown>;
      try {
        updated = await this.requestWithAuthFallback<Record<string, unknown>>({
          method: 'PATCH',
          url: `/environments/${envKey}/featurestates/${featureStateId}/`,
          data: payload,
        });
      } catch (err) {
        // Fallback for Flagsmith versions requiring typed feature_state_value object
        if (
          err instanceof AxiosError &&
          err.response?.status === 400 &&
          data.feature_state_value !== undefined
        ) {
          const val = data.feature_state_value;
          const typedVal =
            val === null
              ? null
              : typeof val === 'boolean'
                ? { type: 'bool', boolean_value: val }
                : typeof val === 'number' && Number.isInteger(val)
                  ? { type: 'int', integer_value: val }
                  : { type: 'unicode', string_value: String(val) };

          updated = await this.requestWithAuthFallback<Record<string, unknown>>({
            method: 'PATCH',
            url: `/environments/${envKey}/featurestates/${featureStateId}/`,
            data: { ...payload, feature_state_value: typedVal },
          });
        } else {
          throw err;
        }
      }

      return {
        id: Number(updated.id),
        feature: updated.feature as Feature,
        environment: Number(updated.environment || 0),
        enabled: Boolean(updated.enabled),
        feature_state_value: unwrapFeatureStateValue(updated.feature_state_value),
        created_at: (updated.created_at as string) || new Date().toISOString(),
        updated_at: (updated.updated_at as string) || new Date().toISOString(),
      };
    } catch (error) {
      this.handleError(error);
    }
  }

  async getAuditLogs(projectId: number): Promise<AuditLog[]> {
    try {
      try {
        const data = await this.requestWithAuthFallback<AuditLog[] | PaginatedResponse<AuditLog>>({
          method: 'GET',
          url: `/audit/?project=${projectId}`,
        });
        return unwrapList(data);
      } catch (err) {
        if (err instanceof AxiosError && err.response?.status === 404) {
          const data = await this.requestWithAuthFallback<AuditLog[] | PaginatedResponse<AuditLog>>({
            method: 'GET',
            url: `/projects/${projectId}/audit/`,
          });
          return unwrapList(data);
        }
        throw err;
      }
    } catch (error) {
      this.handleError(error);
    }
  }

  async checkHealth(): Promise<boolean> {
    try {
      await this.requestWithAuthFallback({
        method: 'GET',
        url: '/organisations/',
      });
      return true;
    } catch {
      return false;
    }
  }
}

export const flagsmithService = new FlagsmithService();
