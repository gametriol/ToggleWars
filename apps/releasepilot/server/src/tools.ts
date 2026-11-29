import { z } from 'zod';
import { audit } from './db.js';
import { isProductionName } from './config.js';
import { flagsmith, rolloutOf } from './flagsmith.js';
import { propose, resolveEnv, schemas, ValidationError } from './operations.js';

export interface ToolContext { conversationId: string }
interface Tool { name: string; description: string; schema: z.ZodType<any>; readOnly: boolean; run: (input: any, ctx: ToolContext) => Promise<unknown> }

const ids = { project_id: z.number().int().positive(), environment_id: z.number().int().positive() };
const featureName = z.string().min(1).max(100);

/** Real Flagsmith evaluation counts for one feature/environment. Returns what Flagsmith says, or the error. */
export async function getExperimentResults(projectId: number, environmentId: number, name: string) {
  const env = await resolveEnv(projectId, environmentId);
  const feature = await flagsmith.findFeature(projectId, name);
  if (!feature) throw new ValidationError(`Feature "${name}" not found in project ${projectId}.`);
  const state = await flagsmith.getFeatureState(env.api_key, feature.id);
  let evaluation: unknown = null, evaluationError: string | null = null, total: number | null = null;
  try {
    evaluation = await flagsmith.evaluationData(projectId, feature.id, env.id);
    if (Array.isArray(evaluation) && evaluation.every((r: any) => typeof r?.count === 'number'))
      total = evaluation.reduce((n: number, r: any) => n + r.count, 0);
  } catch (e) { evaluationError = (e as Error).message; }
  return {
    feature: feature.name, environment: env.name, enabled: state?.enabled ?? null, rollout_percentage: state ? rolloutOf(state) : null,
    total_evaluations_30d: total, evaluation_data: Array.isArray(evaluation) ? evaluation.slice(-30) : evaluation, evaluation_error: evaluationError,
    conversion_or_error_metrics: null,
    limitations: ['Only Flagsmith flag-evaluation counts are available. Conversion, latency and error-rate metrics are NOT connected, so no statistical significance can be computed.',
      'Evaluation data requires SDKs to have analytics enabled; an empty result can mean no traffic or analytics disabled.'],
  };
}

const tools: Tool[] = [
  { name: 'list_projects', readOnly: true, schema: z.object({}),
    description: 'List Flagsmith projects the API key can access. Call first to obtain project ids.',
    run: async () => (await flagsmith.listProjects()).map((p) => ({ id: p.id, name: p.name })) },
  { name: 'list_environments', readOnly: true, schema: z.object({ project_id: ids.project_id }),
    description: 'List environments of a project, flagged as production or not.',
    run: async ({ project_id }) => (await flagsmith.listEnvironments(project_id)).map((e) => ({ id: e.id, name: e.name, is_production: isProductionName(e.name) })) },
  { name: 'list_feature_flags', readOnly: true, schema: z.object({ project_id: ids.project_id, environment_id: ids.environment_id.optional() }),
    description: 'List feature flags of a project. With environment_id, include each flag\'s enabled state, value and rollout percentage there.',
    run: async ({ project_id, environment_id }) => {
      const features = await flagsmith.listFeatures(project_id);
      const states = environment_id ? await flagsmith.listFeatureStates((await resolveEnv(project_id, environment_id)).api_key) : [];
      return features.map((f) => {
        const s = states.find((x) => x.feature === f.id);
        return { name: f.name, type: f.type, description: f.description, ...(s && { enabled: s.enabled, value: s.feature_state_value, rollout_percentage: rolloutOf(s) }) };
      });
    } },
  { name: 'create_feature_flag', readOnly: false, schema: schemas.create_feature_flag,
    description: 'PROPOSE creating a flag. Does not execute: creates a pending approval for the human. Use multivariate=true for any percentage rollout.',
    run: (i, c) => propose('create_feature_flag', i, c.conversationId) },
  { name: 'update_feature_flag', readOnly: false, schema: schemas.update_feature_flag,
    description: 'PROPOSE enabling/disabling a flag or changing its value in one environment. Does not execute: creates a pending approval.',
    run: (i, c) => propose('update_feature_flag', i, c.conversationId) },
  { name: 'configure_rollout', readOnly: false, schema: schemas.configure_rollout,
    description: 'PROPOSE setting the rollout percentage (multivariate allocation) in one environment; 0 rolls back. Standard stages 5/10/25/50/100. Does not execute: creates a pending approval.',
    run: (i, c) => propose('configure_rollout', i, c.conversationId) },
  { name: 'get_experiment_results', readOnly: true, schema: z.object({ ...ids, feature_name: featureName }),
    description: 'Fetch real Flagsmith evaluation data and current rollout for a flag. Reports its own limitations; never invent metrics beyond what this returns.',
    run: (i) => getExperimentResults(i.project_id, i.environment_id, i.feature_name) },
  { name: 'recommend_release_action', readOnly: true,
    schema: z.object({ ...ids, feature_name: featureName, proposed_action: z.enum(['continue', 'pause', 'rollback']), rationale: z.string().min(10).max(1500) }),
    description: 'Record a RECOMMENDATION (never executes anything). The server re-fetches evidence; with no usable evidence it downgrades to "hold / insufficient data". Follow with propose tools only if the human wants to act.',
    run: async (i, c) => {
      const ev = await getExperimentResults(i.project_id, i.environment_id, i.feature_name);
      const hasData = typeof ev.total_evaluations_30d === 'number' && ev.total_evaluations_30d > 0;
      const rec = hasData
        ? { action: i.proposed_action, confidence: 'low' as const, caveat: 'Based on exposure volume only; no error-rate or conversion metrics are connected.' }
        : { action: 'hold' as const, confidence: 'none' as const, caveat: 'Insufficient data: Flagsmith returned no evaluation volume, so continuing cannot be justified. Original proposal was "' + i.proposed_action + '".' };
      const out = { recommendation: { ...rec, rationale: i.rationale }, evidence: ev, executed: false };
      audit({ actor: 'agent', type: 'recommendation', tool: 'recommend_release_action', projectId: i.project_id, environment: ev.environment, feature: ev.feature,
        previous: { rollout_percentage: ev.rollout_percentage }, next: rec, result: 'n/a', detail: i.rationale, conversationId: c.conversationId });
      return out;
    } },
];

export const toolDefs = tools.map((t) => {
  const { $schema, ...input_schema } = z.toJSONSchema(t.schema) as any;
  return { name: t.name, description: t.description, input_schema };
});

/** Runs a tool. Every call is audited; failures are returned as errors, never as fake successes. */
export async function runTool(name: string, input: unknown, ctx: ToolContext): Promise<{ ok: boolean; data: unknown }> {
  const tool = tools.find((t) => t.name === name);
  if (!tool) return { ok: false, data: { error: `Unknown tool "${name}".` } };
  const parsed = tool.schema.safeParse(input);
  if (!parsed.success) return { ok: false, data: { error: 'Invalid input: ' + parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') } };
  try {
    const data = await tool.run(parsed.data, ctx);
    if (tool.readOnly && name !== 'recommend_release_action')
      audit({ actor: 'agent', type: 'tool_call', tool: name, projectId: (parsed.data as any).project_id, result: 'success', detail: JSON.stringify(parsed.data), conversationId: ctx.conversationId });
    return { ok: true, data };
  } catch (e) {
    const msg = (e as Error).message;
    audit({ actor: 'agent', type: 'tool_call', tool: name, projectId: (parsed.data as any).project_id, result: 'failure', detail: msg, conversationId: ctx.conversationId });
    return { ok: false, data: { error: msg } };
  }
}
