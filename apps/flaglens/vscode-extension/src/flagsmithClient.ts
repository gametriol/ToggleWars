import axios, { AxiosInstance, AxiosError } from 'axios';
import { FeatureState, FlagsmithConfig } from './types';

export class FlagsmithClient {
  private flagsApi: AxiosInstance;
  private managementApi: AxiosInstance;
  private config: FlagsmithConfig;
  private authScheme: 'Api-Key' | 'Token' = 'Api-Key';

  constructor(config: FlagsmithConfig) {
    this.config = config;

    this.flagsApi = axios.create({
      baseURL: config.apiUrl.replace(/\/+$/, ''),
      headers: {
        'X-Environment-Key': config.environmentKey,
        'Content-Type': 'application/json',
      },
    });

    this.managementApi = axios.create({
      baseURL: config.apiUrl.replace(/\/+$/, ''),
      headers: {
        'Content-Type': 'application/json',
      },
    });
    this.applyToken(config.apiToken);
  }

  private applyToken(token: string): void {
    const trimmed = token.trim();
    if (trimmed.startsWith('Token ')) {
      this.authScheme = 'Token';
      this.managementApi.defaults.headers['Authorization'] = trimmed;
    } else if (trimmed.startsWith('Api-Key ')) {
      this.authScheme = 'Api-Key';
      this.managementApi.defaults.headers['Authorization'] = trimmed;
    } else {
      this.authScheme = 'Api-Key';
      this.managementApi.defaults.headers['Authorization'] = trimmed ? `Api-Key ${trimmed}` : '';
    }
  }

  async getFlags(): Promise<FeatureState[]> {
    if (!this.config.environmentKey) {
      return [];
    }
    const response = await this.flagsApi.get('/flags/');
    return response.data;
  }

  async toggleFlag(featureStateId: number, enabled: boolean): Promise<FeatureState> {
    if (!this.config.environmentKey) {
      throw new Error('flaglens.environmentKey setting is required to toggle flags');
    }
    const url = `/environments/${this.config.environmentKey}/featurestates/${featureStateId}/`;
    try {
      const response = await this.managementApi.patch(url, { enabled });
      return response.data;
    } catch (error) {
      if (
        error instanceof AxiosError &&
        error.response?.status === 401 &&
        this.config.apiToken &&
        !this.config.apiToken.startsWith('Token ') &&
        !this.config.apiToken.startsWith('Api-Key ')
      ) {
        const alternate = this.authScheme === 'Api-Key' ? 'Token' : 'Api-Key';
        const response = await this.managementApi.patch(
          url,
          { enabled },
          { headers: { Authorization: `${alternate} ${this.config.apiToken.trim()}` } }
        );
        this.authScheme = alternate;
        this.managementApi.defaults.headers['Authorization'] = `${alternate} ${this.config.apiToken.trim()}`;
        return response.data;
      }
      throw error;
    }
  }

  async getFlagDetail(featureStateId: number): Promise<FeatureState> {
    const flags = await this.getFlags();
    const flag = flags.find((f) => f.id === featureStateId);
    if (!flag) {
      throw new Error(`Flag with state ID ${featureStateId} not found`);
    }
    return flag;
  }

  async healthCheck(): Promise<boolean> {
    try {
      if (!this.config.environmentKey) {
        return false;
      }
      await this.flagsApi.get('/flags/');
      return true;
    } catch {
      return false;
    }
  }

  updateConfig(config: FlagsmithConfig): void {
    this.config = config;
    const baseUrl = config.apiUrl.replace(/\/+$/, '');
    this.flagsApi.defaults.headers['X-Environment-Key'] = config.environmentKey;
    this.flagsApi.defaults.baseURL = baseUrl;
    this.managementApi.defaults.baseURL = baseUrl;
    this.applyToken(config.apiToken);
  }
}
