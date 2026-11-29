import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { db, audit } from './db.js';
import { ROLLOUT_STAGES, isProductionName } from './config.js';
import { flagsmith, rolloutOf, type Environment, type Feature, type FeatureState, FlagsmithError } from './flagsmith.js';

export class ValidationError extends Error {}

const FeatureName = z.string().regex(/^[a-zA-Z0-9_.-]{1,100}$/, 'Feature names may only contain letters, digits, _ . - (max 100).');
const Ids = { project_id: z.number().int().positive(), environment_id: z.number().int().positive() };

export const schemas = {
  create_feature_flag: z.object({
    project_id: Ids.project_id, name: FeatureName, description: z.string().max(500).optional(),
    multivariate: z.boolean().default(false).describe('Create as multivariate (required for percentage rollouts).'),
  }),
  update_feature_flag: z.object({
    ...Ids, feature_name: FeatureName,
    enabled: z.boolean().optional(), value: z.string().max(2000).optional().describe('New control/default string value.'),
  }).refine((v) => v.enabled !== undefined || v.value !== undefined, 'Provide at least one of: enabled, value.'),
  configure_rollout: z.object({
    ...Ids, feature_name: FeatureName,
    percentage: z.number().int().min(0).max(100).describe(`Target % of users. Standard stages: ${ROLLOUT_STAGES.join(', ')}. 0 = roll back.`),
  }),
};
export type OpKind = keyof typeof schemas;

export interface Plan {
  summary: string; before: unknown; after: unknown; warnings: string[]; steps: string[];
}
export interface Approval {
  id: string; created_at: string; decided_at: string | null; conversation_id: string | null; kind: OpKind;
  project_id: number; environment_id: number | null; environment_name: string | null; is_production: boolean;
  feature: string; params: any; plan: Plan; status: 'pending' | 'executing' | 'rejected' | 'executed' | 'failed'; result: any;
}

export async function resolveEnv(projectId: number, envId: number): Promise<Environment> {
  const env = (await flagsmith.listEnvironments(projectId)).find((e) => e.id === envId);
  if (!env) throw new ValidationError(`Environment ${envId} does not belong to project ${projectId}. Call list_environments first.`);
  return env;
}

async function requireFeature(projectId: number, name: string): Promise<Feature> {
  const f = await flagsmith.findFeature(projectId, name);
  if (!f) throw new ValidationError(`Feature "${name}" does not exist in project ${projectId}. Propose create_feature_flag first.`);
  return f;
}
async function requireState(env: Environment, feature: Feature): Promise<FeatureState> {
  const s = await flagsmith.getFeatureState(env.api_key, feature.id);
  if (!s) throw new ValidationError(`No feature state for "${feature.name}" in environment "${env.name}".`);
  return s;
}
const snapshot = (s: FeatureState) => ({ enabled: s.enabled, value: s.feature_state_value, rollout_percentage: rolloutOf(s) });

/** Highest rollout of this feature across non-production environments (used to flag prod-ahead-of-staging). */
async function stagingRollouts(projectId: number, feature: Feature) {
  const out: { environment: string; rollout: number | null }[] = [];
  for (const e of (await flagsmith.listEnvironments(projectId)).filter((e) => !isProductionName(e.name))) {
    const s = await flagsmith.getFeatureState(e.api_key, feature.id);
    out.push({ environment: e.name, rollout: s ? rolloutOf(s) : null });
  }
  return out;
}

function mvOptionIds(feature: Feature, state: FeatureState): number[] {
  const fromState = state.multivariate_feature_state_values?.map((v) => v.multivariate_feature_option) ?? [];
  return fromState.length ? fromState : (feature.multivariate_options ?? []).map((o) => o.id);
}

// ---------- Propose: validate + build a preview, never mutate Flagsmith ----------
export async function propose(kind: OpKind, rawParams: unknown, conversationId?: string) {
  const parsed = schemas[kind].safeParse(rawParams);
  if (!parsed.success) throw new ValidationError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
  const p: any = parsed.data;
  const warnings: string[] = [];
  let env: Environment | null = null, plan: Plan;

  if (kind === 'create_feature_flag') {
    if (await flagsmith.findFeature(p.project_id, p.name)) throw new ValidationError(`Feature "${p.name}" already exists.`);
    plan = {
      summary: `Create ${p.multivariate ? 'multivariate' : 'standard'} flag "${p.name}" (disabled by default)`,
      before: null,
      after: { name: p.name, type: p.multivariate ? 'MULTIVARIATE' : 'STANDARD', default_enabled: false, ...(p.multivariate && { control: 'control', option: 'treatment @ 0%' }) },
      warnings: ['Flags are project-level in Flagsmith: this flag will appear in every environment, disabled.'],
      steps: ['POST /projects/{id}/features/', 'Read the flag back to verify it exists'],
    };
  } else {
    env = await resolveEnv(p.project_id, p.environment_id);
    const feature = await requireFeature(p.project_id, p.feature_name);
    const state = await requireState(env, feature);
    const prod = isProductionName(env.name);
    if (prod) warnings.push(`PRODUCTION environment "${env.name}": real users are affected immediately.`);

    if (kind === 'update_feature_flag') {
      const after = { ...snapshot(state), ...(p.enabled !== undefined && { enabled: p.enabled }), ...(p.value !== undefined && { value: p.value }) };
      if (JSON.stringify(after) === JSON.stringify(snapshot(state))) throw new ValidationError('No change: the requested values already match the current state.');
      if (prod && p.enabled === false) warnings.push('Disables the flag for all users in production.');
      plan = { summary: `Update "${feature.name}" in ${env.name}`, before: snapshot(state), after, warnings, steps: ['PATCH feature state', 'Read state back to verify'] };
    } else {
      if (feature.type !== 'MULTIVARIATE' || !mvOptionIds(feature, state).length)
        throw new ValidationError(`"${feature.name}" is not multivariate, so it cannot do percentage rollouts. Propose a new multivariate flag instead.`);
      const cur = rolloutOf(state) ?? 0;
      if (p.percentage === cur && state.enabled) throw new ValidationError(`"${feature.name}" is already at ${cur}% in ${env.name}.`);
      if (p.percentage > 0 && !(ROLLOUT_STAGES as readonly number[]).includes(p.percentage))
        warnings.push(`${p.percentage}% is not a standard stage (${ROLLOUT_STAGES.join('/')}%).`);
      const nextStage = ROLLOUT_STAGES.find((s) => s > cur);
      if (nextStage !== undefined && p.percentage > nextStage) warnings.push(`Skips ahead of the next stage (${nextStage}%) from the current ${cur}%.`);
      if (prod && p.percentage > 0) {
        const stg = await stagingRollouts(p.project_id, feature);
        const best = Math.max(-1, ...stg.map((s) => s.rollout ?? -1));
        if (best < p.percentage) warnings.push(`Staging is at ${best < 0 ? 'no measured rollout' : best + '%'}; production would exceed it.`);
      }
      const enabling = p.percentage > 0 && !state.enabled;
      if (enabling) warnings.push('Flag is currently disabled; this will also enable it.');
      plan = {
        summary: p.percentage === 0 ? `Roll back "${feature.name}" to 0% in ${env.name}` : `Set "${feature.name}" rollout to ${p.percentage}% in ${env.name}`,
        before: snapshot(state), after: { enabled: state.enabled || enabling, value: state.feature_state_value, rollout_percentage: p.percentage },
        warnings, steps: ['PATCH feature state (multivariate allocation)', 'Read state back and compare to target'],
      };
    }
  }

  const id = randomUUID();
  const featureName = p.name ?? p.feature_name;
  db.prepare(`INSERT INTO approvals VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    id, new Date().toISOString(), null, conversationId ?? null, kind, p.project_id, env?.id ?? null, env?.name ?? null,
    env && isProductionName(env.name) ? 1 : 0, featureName, JSON.stringify(p), JSON.stringify(plan), 'pending', null);
  audit({ actor: 'agent', type: 'approval_requested', tool: kind, projectId: p.project_id, environment: env?.name, feature: featureName,
    previous: plan.before, next: plan.after, result: 'n/a', detail: plan.summary, approvalId: id, conversationId });
  return { approval_id: id, status: 'pending_approval', executed: false, is_production: !!env && isProductionName(env.name), plan,
    note: 'NOT executed. A human must approve this in the dashboard before anything changes in Flagsmith.' };
}

// ---------- Approvals ----------
const hydrate = (r: any): Approval => ({ ...r, is_production: !!r.is_production, params: JSON.parse(r.params), plan: JSON.parse(r.plan), result: r.result ? JSON.parse(r.result) : null });
export const listApprovals = (status?: string) =>
  (db.prepare(`SELECT * FROM approvals ${status ? 'WHERE status = ?' : ''} ORDER BY created_at DESC LIMIT 100`).all(...(status ? [status] : [])) as any[]).map(hydrate);
export const getApproval = (id: string) => { const r = db.prepare('SELECT * FROM approvals WHERE id = ?').get(id); return r ? hydrate(r) : null; };

export function reject(id: string) {
  const a = getApproval(id);
  if (!a || a.status !== 'pending') throw new ValidationError('Approval not found or no longer pending.');
  db.prepare(`UPDATE approvals SET status='rejected', decided_at=? WHERE id=?`).run(new Date().toISOString(), id);
  audit({ actor: 'user', type: 'rejected', tool: a.kind, projectId: a.project_id, environment: a.environment_name ?? undefined, feature: a.feature, result: 'n/a', approvalId: id });
}

export async function approveAndExecute(id: string, confirmEnvironment?: string) {
  const a = getApproval(id);
  if (!a || a.status !== 'pending') throw new ValidationError('Approval not found or no longer pending.');
  if (a.is_production && confirmEnvironment !== a.environment_name)
    throw new ValidationError(`Production change: type the environment name "${a.environment_name}" to confirm.`);
  // Claim the approval atomically so a double-click cannot execute twice.
  const claimed = db.prepare(`UPDATE approvals SET decided_at=?, status='executing' WHERE id=? AND status='pending'`).run(new Date().toISOString(), id);
  if (claimed.changes !== 1) throw new ValidationError('Approval already handled.');
  audit({ actor: 'user', type: 'approved', tool: a.kind, projectId: a.project_id, environment: a.environment_name ?? undefined, feature: a.feature, result: 'n/a', approvalId: id });

  let previous: unknown = null;
  try {
    const p = a.params;
    let after: unknown;
    if (a.kind === 'create_feature_flag') {
      const created = await flagsmith.createFeature(p.project_id, {
        name: p.name, description: p.description ?? '', default_enabled: false,
        type: p.multivariate ? 'MULTIVARIATE' : 'STANDARD',
        ...(p.multivariate && { initial_value: 'control', multivariate_options: [{ type: 'unicode', string_value: 'treatment', default_percentage_allocation: 0 }] }),
      });
      const check = await flagsmith.findFeature(p.project_id, p.name);
      if (!check) throw new Error('Flagsmith accepted the request but the flag was not found on read-back.');
      after = { id: created.id, name: check.name, type: check.type };
    } else {
      const env = await resolveEnv(p.project_id, p.environment_id);
      const feature = await requireFeature(p.project_id, p.feature_name);
      const state = await requireState(env, feature);       // fresh state, not the proposal-time one
      previous = snapshot(state);
      let patch: Record<string, unknown>;
      if (a.kind === 'update_feature_flag') {
        patch = { ...(p.enabled !== undefined && { enabled: p.enabled }), ...(p.value !== undefined && { feature_state_value: p.value }) };
      } else {
        const existing = state.multivariate_feature_state_values ?? [];
        patch = {
          ...(p.percentage > 0 && { enabled: true }),
          multivariate_feature_state_values: mvOptionIds(feature, state).map((optId, i) => ({
            ...(existing.find((e) => e.multivariate_feature_option === optId)?.id && { id: existing.find((e) => e.multivariate_feature_option === optId)!.id }),
            multivariate_feature_option: optId, percentage_allocation: i === 0 ? p.percentage : 0,
          })),
        };
      }
      await flagsmith.updateFeatureState(env.api_key, state.id, patch);
      const fresh = await requireState(env, feature);       // read-back verification
      after = snapshot(fresh);
      if (a.kind === 'configure_rollout' && rolloutOf(fresh) !== p.percentage)
        throw new Error(`Read-back mismatch: Flagsmith reports ${rolloutOf(fresh)}% but ${p.percentage}% was requested.`);
      if (a.kind === 'update_feature_flag' && p.enabled !== undefined && fresh.enabled !== p.enabled)
        throw new Error(`Read-back mismatch: enabled is ${fresh.enabled}, requested ${p.enabled}.`);
    }
    db.prepare(`UPDATE approvals SET status='executed', result=? WHERE id=?`).run(JSON.stringify({ ok: true, after }), id);
    audit({ actor: 'system', type: 'executed', tool: a.kind, projectId: a.project_id, environment: a.environment_name ?? undefined, feature: a.feature, previous, next: after, result: 'success', approvalId: id, conversationId: a.conversation_id ?? undefined });
    return { ok: true, previous, after };
  } catch (err) {
    const message = err instanceof FlagsmithError || err instanceof Error ? err.message : String(err);
    db.prepare(`UPDATE approvals SET status='failed', result=? WHERE id=?`).run(JSON.stringify({ ok: false, error: message }), id);
    audit({ actor: 'system', type: 'execution_failed', tool: a.kind, projectId: a.project_id, environment: a.environment_name ?? undefined, feature: a.feature, previous, result: 'failure', detail: message, approvalId: id, conversationId: a.conversation_id ?? undefined });
    return { ok: false, error: message };
  }
}
