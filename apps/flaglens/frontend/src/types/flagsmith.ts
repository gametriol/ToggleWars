export interface Organisation {
  id: number;
  name: string;
}

export interface Project {
  id: number;
  name: string;
  created_date: string;
  organisation: number;
}

export interface Environment {
  id: number;
  name: string;
  api_key: string;
  project: number;
}

export interface Feature {
  id: number;
  name: string;
  type: string;
  description: string | null;
  initial_value: string | null;
  default_enabled: boolean;
  created_date: string;
  project: number;
}

export interface FeatureState {
  id: number;
  feature: Feature;
  environment: number;
  enabled: boolean;
  feature_state_value: string | number | boolean | null;
  created_at: string;
  updated_at: string;
}

export interface Flag {
  id: number;
  feature: {
    id: number;
    name: string;
    type: string;
  };
  enabled: boolean;
  feature_state_value: string | number | boolean | null;
}

export interface AuditLog {
  id: number;
  created_date: string;
  log: string;
  author: {
    id: number;
    email: string;
    first_name: string;
    last_name: string;
  } | null;
  environment: {
    id: number;
    name: string;
  } | null;
  project: {
    id: number;
    name: string;
  };
  related_object_type: string;
  related_object_id: number;
}

export interface CompareResult {
  featureName: string;
  featureId: number;
  environments: {
    [envKey: string]: {
      enabled: boolean;
      value: string | number | boolean | null;
    };
  };
}

export interface HealthStatus {
  status: string;
  flagsmithApiUrl?: string;
  timestamp: string;
  error?: string;
}
