import { Router, Request, Response } from 'express';
import { flagsmithService } from '../services/flagsmith';
import config from '../config';
import { HealthStatus } from '../types';

const router = Router();

router.get('/', async (_req: Request, res: Response) => {
  const isHealthy = await flagsmithService.checkHealth();

  const healthStatus: HealthStatus = {
    status: isHealthy ? 'healthy' : 'unhealthy',
    flagsmithApiUrl: config.flagsmithApiUrl,
    timestamp: new Date().toISOString(),
  };

  if (!isHealthy) {
    healthStatus.error = 'Unable to connect to Flagsmith API';
  }

  res.status(isHealthy ? 200 : 503).json(healthStatus);
});

export default router;
