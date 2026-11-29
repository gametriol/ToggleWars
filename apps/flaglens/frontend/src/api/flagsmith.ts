import client from './client';
import type {
  Project,
  Environment,
  FeatureState,
  AuditLog,
  CompareResult,
  HealthStatus,
} from '../types/flagsmith';

export async function getProjects(): Promise<Project[]> {
  const { data } = await client.get<Project[]>('/projects');
  return data;
}

export async function getEnvironments(): Promise<Environment[]> {
  const { data } = await client.get<Environment[]>('/environments');
  return data;
}

export async function getFeatureStates(envKey: string): Promise<FeatureState[]> {
  const { data } = await client.get<FeatureState[]>(`/feature-states/${envKey}`);
  return data;
}

export async function updateFeatureState(
  envKey: string,
  featureStateId: number,
  payload: { enabled?: boolean; feature_state_value?: string | number | boolean | null }
): Promise<FeatureState> {
  const { data } = await client.put<FeatureState>(
    `/feature-states/${envKey}/${featureStateId}`,
    payload
  );
  return data;
}

export async function getAuditLogs(projectId: number): Promise<AuditLog[]> {
  const { data } = await client.get<AuditLog[]>(`/audit-logs/${projectId}`);
  return data;
}

export async function compareEnvironments(envKeys: string[]): Promise<CompareResult[]> {
  const { data } = await client.get<CompareResult[] | { features: CompareResult[] }>('/compare', {
    params: { envKeys: envKeys.join(',') },
  });
  return Array.isArray(data) ? data : data.features || [];
}

export async function checkHealth(): Promise<HealthStatus> {
  const { data } = await client.get<HealthStatus>('/health');
  return data;
}
