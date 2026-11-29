const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const res = await fetch(`${API_BASE}/api${normalizedPath}`, {
    method: init?.method ?? 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as any).error ?? `Request failed (${res.status})`);
  return data as T;
}

export interface Env { id: number; name: string; is_production: boolean }
export interface Flag { name: string; type: string; description?: string; enabled: boolean | null; value: unknown; rollout_percentage: number | null }
export interface Approval { id: string; created_at: string; kind: string; environment_name: string | null; is_production: boolean; feature: string; status: string;
  plan: { summary: string; before: unknown; after: unknown; warnings: string[] }; result: { ok: boolean; error?: string } | null }
export interface AuditRow { id: string; ts: string; actor: string; type: string; tool: string | null; environment: string | null; feature: string | null; previous: unknown; next: unknown; result: string; detail: string | null }
export interface TraceItem { tool: string; input: unknown; ok: boolean; approval_id?: string }