import 'dotenv/config';

// Secrets live only in server-side env vars. Nothing in this file is ever sent to the browser.
export const config = {
  port: Number(process.env.PORT ?? 8788),
  flagsmithApi: (process.env.FLAGSMITH_API_URL ?? 'https://api.flagsmith.com/api/v1').replace(/\/$/, ''),
  flagsmithKey: process.env.FLAGSMITH_API_KEY ?? '',
  // "Api-Key" for organisation API keys, "Token" for personal API tokens.
  flagsmithAuthScheme: process.env.FLAGSMITH_AUTH_SCHEME ?? 'Api-Key',
  cohereKey: process.env.COHERE_API_KEY ?? '',
  model: process.env.COHERE_MODEL || 'command-a-plus-05-2026',
  dbPath: process.env.DB_PATH ?? './releasepilot.db',
  productionPattern: new RegExp(process.env.PRODUCTION_ENV_PATTERN ?? 'prod', 'i'),
};

export const ROLLOUT_STAGES = [5, 10, 25, 50, 100] as const;
export const isProductionName = (name: string) => config.productionPattern.test(name);

/** Remove anything that looks like a credential before text is logged or returned to a client. */
export function redact(text: string): string {
  let out = text;
  for (const secret of [config.flagsmithKey, config.cohereKey]) {
    if (secret.length > 8) out = out.split(secret).join('[redacted]');
  }
  return out;
}
