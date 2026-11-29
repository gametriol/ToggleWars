import { z } from "zod";

const environmentSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
  HOST: z.string().min(1).default("127.0.0.1"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  RELEASEPILOT_SOURCE: z.enum(["fixture", "flagsmith"]).default("fixture"),
  RELEASEPILOT_DB_PATH: z.string().min(1).default(".releasepilot/releasepilot.sqlite"),
  FLAGSMITH_API_URL: z.url().default("https://api.flagsmith.com/api/v1"),
  FLAGSMITH_API_KEY: z.string().optional(),
  FLAGSMITH_PROJECT_ID: z.string().optional(),
});

export type AppConfig = z.infer<typeof environmentSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const config = environmentSchema.parse(env);
  if (config.RELEASEPILOT_SOURCE === "flagsmith") {
    if (!config.FLAGSMITH_API_KEY || !config.FLAGSMITH_PROJECT_ID) {
      throw new Error(
        "Flagsmith mode requires FLAGSMITH_API_KEY and FLAGSMITH_PROJECT_ID.",
      );
    }
  }
  return config;
}
