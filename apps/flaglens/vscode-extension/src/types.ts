export interface FeatureFlag {
  id: number;
  name: string;
  description: string;
  type: string;
  default_enabled: boolean;
  initial_value: string;
  created_date: string;
  project: number;
}

export interface FeatureState {
  id: number;
  feature: FeatureFlag;
  enabled: boolean;
  feature_state_value: string | number | boolean | null;
  environment: number;
}

export interface Environment {
  id: number;
  name: string;
  api_key: string;
  project: number;
}

export interface Project {
  id: number;
  name: string;
  organisation: number;
}

export interface FlagsmithConfig {
  apiUrl: string;
  apiToken: string;
  environmentKey: string;
}
