import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

interface Config {
  flagsmithApiUrl: string;
  flagsmithApiToken: string;
  flagsmithEnvironmentKey: string;
  port: number;
}

const config: Config = {
  flagsmithApiUrl: process.env.FLAGSMITH_API_URL || 'http://localhost:8000/api/v1',
  flagsmithApiToken: process.env.FLAGSMITH_API_TOKEN || '',
  flagsmithEnvironmentKey: process.env.FLAGSMITH_ENVIRONMENT_KEY || '',
  port: parseInt(process.env.PORT || '3001', 10),
};

export default config;
