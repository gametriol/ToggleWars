import { config, redact } from './config.js';
import { runTool, toolDefs } from './tools.js';

const SYSTEM = `You are ReleasePilot, an AI release-management agent built on Flagsmith.
You turn a developer's natural-language release request into real Flagsmith operations using your tools.

Rules you must follow:
1. Never guess ids. Call list_projects / list_environments / list_feature_flags to find them. If the project or environment is ambiguous, ask.
2. create_feature_flag, update_feature_flag and configure_rollout only PROPOSE changes; a human approves them in the dashboard. After proposing, say clearly "Proposed, waiting for your approval. Nothing has changed yet." Never say a change was made unless a tool result says executed.
3. Roll out in staging before production. Percentage rollouts need a multivariate flag. Standard stages: 5, 10, 25, 50, 100. Custom percentages are allowed but get a warning.
4. For monitoring, call get_experiment_results. Report only numbers the tool returned and state its limitations. Never invent metrics, significance or traffic.
5. Call recommend_release_action to give a continue / pause / rollback recommendation, and label it a recommendation. If data is insufficient, say so plainly.
6. If a tool returns an error, report it honestly and suggest a fix. Do not retry blindly or pretend success.
Be concise. Use plain language, no emoji.`;

type CohereToolCall = {
  id: string;
  function: { name: string; arguments: string | Record<string, unknown> };
};
type CohereContent = string | { type: string; text?: string }[] | null;
type CohereMessage = {
  role: 'user' | 'assistant' | 'tool';
  content?: CohereContent;
  tool_calls?: CohereToolCall[];
  tool_call_id?: string;
};
type CohereResponse = { message: CohereMessage };

const histories = new Map<string, CohereMessage[]>();

const cohereTools = toolDefs.map(({ name, description, input_schema }) => ({
  type: 'function' as const,
  function: { name, description, parameters: input_schema },
}));

async function chatCompletion(messages: CohereMessage[]): Promise<CohereResponse> {
  const res = await fetch('https://api.cohere.com/v2/chat', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.cohereKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 2000,
      messages: [{ role: 'system', content: SYSTEM }, ...messages],
      tools: cohereTools,
    }),
  });
  const body = await res.text();
  if (!res.ok) {
    throw new Error(redact(`Cohere Chat API failed with HTTP ${res.status}: ${body.slice(0, 500)}`));
  }
  try {
    return JSON.parse(body) as CohereResponse;
  } catch {
    throw new Error('Cohere Chat API returned invalid JSON.');
  }
}

function messageText(content: CohereContent): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.filter((part) => part.type === 'text' && part.text).map((part) => part.text).join('\n');
}

export interface TraceItem { tool: string; input: unknown; ok: boolean; approval_id?: string }

export async function chat(conversationId: string, message: string) {
  if (!config.cohereKey) throw Object.assign(new Error('COHERE_API_KEY is not configured on the server.'), { status: 503 });
  const history = histories.get(conversationId) ?? [];
  history.push({ role: 'user', content: message });
  const trace: TraceItem[] = [];

  for (let turn = 0; turn < 10; turn++) {
    const res = await chatCompletion(history);
    history.push(res.message);
    const uses = res.message.tool_calls ?? [];
    if (!uses.length) {
      histories.set(conversationId, history.slice(-40));
      const reply = messageText(res.message.content ?? null);
      return { reply: redact(reply), trace };
    }
    for (const call of uses) {
      const input = typeof call.function.arguments === 'string'
        ? JSON.parse(call.function.arguments)
        : call.function.arguments;
      const out = await runTool(call.function.name, input, { conversationId });
      trace.push({ tool: call.function.name, input, ok: out.ok, approval_id: (out.data as any)?.approval_id });
      history.push({
        role: 'tool',
        tool_call_id: call.id,
        content: redact(JSON.stringify(out.data)),
      });
    }
  }
  histories.set(conversationId, history.slice(-40));
  return { reply: 'I stopped after too many tool steps. Please narrow the request.', trace };
}
