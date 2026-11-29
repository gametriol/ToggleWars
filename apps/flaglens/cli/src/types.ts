export interface Feature {
  id: number;
  name: string;
  type: string | null;
  description: string | null;
  initial_value: string | null;
  default_enabled: boolean;
  created_date: string;
  project: number;
}

export interface FeatureState {
  id: number;
  feature: Feature;
  enabled: boolean;
  feature_state_value: string | number | boolean | null;
  environment: number;
  identity?: number | null;
  feature_segment?: number | null;
}

export interface Flag {
  id: number;
  feature: {
    id: number;
    name: string;
    type: string | null;
    description: string | null;
  };
  enabled: boolean;
  feature_state_value: string | number | boolean | null;
}

export interface Environment {
  id: number;
  name: string;
  api_key: string;
  project: number;
  minimum_change_request_approvals: number | null;
  allow_client_traits: boolean;
}

export interface Project {
  id: number;
  name: string;
  organisation: number;
  hide_disabled_flags: boolean | null;
  enable_realtime_updates: boolean;
}

export interface Organisation {
  id: number;
  name: string;
  webhook_notification_email: string | null;
  created_date: string;
  num_seats: number;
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
  } | null;
  related_object_id: number | null;
  related_object_type: string | null;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface CLIConfig {
  apiUrl: string;
  apiToken: string;
  json: boolean;
}
