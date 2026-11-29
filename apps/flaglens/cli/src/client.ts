import axios, { AxiosInstance, AxiosError, AxiosRequestConfig } from 'axios';
import { Flag, FeatureState, Project, Environment, Organisation, PaginatedResponse } from './types';

function unwrapList<T>(data: T[] | PaginatedResponse<T>): T[] {
  if (Array.isArray(data)) {
    return data;
  }
  if (data && Array.isArray(data.results)) {
    return data.results;
  }
  return [];
}

export class FlagsmithClient {
  private http: AxiosInstance;
  private authScheme: 'Api-Key' | 'Token';
  private rawToken: string;
  private explicitPrefix: boolean;

  constructor(apiUrl: string, apiToken: string) {
    const trimmed = apiToken.trim();
    if (trimmed.startsWith('Token ')) {
      this.authScheme = 'Token';
      this.rawToken = trimmed.slice(6).trim();
      this.explicitPrefix = true;
    } else if (trimmed.startsWith('Api-Key ')) {
      this.authScheme = 'Api-Key';
      this.rawToken = trimmed.slice(8).trim();
      this.explicitPrefix = true;
    } else {
      this.authScheme = 'Api-Key';
      this.rawToken = trimmed;
      this.explicitPrefix = false;
    }

    this.http = axios.create({
      baseURL: apiUrl.replace(/\/+$/, ''),
      timeout: 15000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  private async requestWithAuth<T>(reqConfig: AxiosRequestConfig): Promise<T> {
    try {
      const response = await this.http.request<T>({
        ...reqConfig,
        headers: {
          ...reqConfig.headers,
          Authorization: `${this.authScheme} ${this.rawToken}`,
        },
      });
      return response.data;
    } catch (error) {
      if (
        error instanceof AxiosError &&
        error.response?.status === 401 &&
        this.rawToken &&
        !this.explicitPrefix
      ) {
        const alternateScheme = this.authScheme === 'Api-Key' ? 'Token' : 'Api-Key';
        const response = await this.http.request<T>({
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

  /**
   * Get flags for an environment using the environment key (public endpoint).
   */
  async getFlags(envKey: string): Promise<Flag[]> {
    const response = await this.http.get<Flag[]>('/flags/', {
      headers: {
        'X-Environment-Key': envKey,
      },
    });
    return response.data;
  }

  /**
   * Get feature states for an environment (admin endpoint).
   */
  async getFeatureStates(envKey: string): Promise<FeatureState[]> {
    const data = await this.requestWithAuth<FeatureState[] | PaginatedResponse<FeatureState>>({
      method: 'GET',
      url: `/environments/${envKey}/featurestates/`,
    });
    return unwrapList(data);
  }

  /**
   * Get all projects.
   */
  async getProjects(): Promise<Project[]> {
    const data = await this.requestWithAuth<Project[] | PaginatedResponse<Project>>({
      method: 'GET',
      url: '/projects/',
    });
    return unwrapList(data);
  }

  /**
   * Get all environments.
   */
  async getEnvironments(): Promise<Environment[]> {
    const data = await this.requestWithAuth<Environment[] | PaginatedResponse<Environment>>({
      method: 'GET',
      url: '/environments/',
    });
    return unwrapList(data);
  }

  /**
   * Toggle a flag's enabled state.
   */
  async toggleFlag(
    envKey: string,
    featureStateId: number,
    enabled: boolean
  ): Promise<FeatureState> {
    return this.requestWithAuth<FeatureState>({
      method: 'PATCH',
      url: `/environments/${envKey}/featurestates/${featureStateId}/`,
      data: { enabled },
    });
  }

  /**
   * Health check - verify API connectivity by fetching organisations.
   */
  async healthCheck(): Promise<Organisation[]> {
    const data = await this.requestWithAuth<Organisation[] | PaginatedResponse<Organisation>>({
      method: 'GET',
      url: '/organisations/',
    });
    return unwrapList(data);
  }
}
