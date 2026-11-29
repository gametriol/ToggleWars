import { Router, Request, Response, NextFunction } from 'express';
import { flagsmithService } from '../services/flagsmith';

const router = Router();

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const environments = await flagsmithService.getEnvironments();
    res.json(environments);
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: 'Invalid environment ID', status: 400 });
      return;
    }
    const environments = await flagsmithService.getEnvironments();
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
