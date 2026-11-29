import { Router, Request, Response, NextFunction } from 'express';
import { flagsmithService } from '../services/flagsmith';

const router = Router();

function parseProjectId(value: unknown): number | null {
  if (typeof value !== 'string') {
    return null;
  }
  const projectId = Number(value);
  return Number.isInteger(projectId) && projectId > 0 ? projectId : null;
}

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const projectId = parseProjectId(req.query.project);
    if (projectId === null) {
      res.status(400).json({ message: 'A valid project query parameter is required', status: 400 });
      return;
    }
    const environments = await flagsmithService.getEnvironments(projectId);
    res.json(environments);
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const projectId = parseProjectId(req.query.project);
    if (projectId === null) {
      res.status(400).json({ message: 'A valid project query parameter is required', status: 400 });
      return;
    }
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: 'Invalid environment ID', status: 400 });
      return;
    }
    const environments = await flagsmithService.getEnvironments(projectId);
    const environment = environments.find((env) => env.id === id);
    if (!environment) {
      res.status(404).json({ message: 'Environment not found', status: 404 });
      return;
    }
    res.json(environment);
  } catch (error) {
    next(error);
  }
});

export default router;
