import { Router, Request, Response, NextFunction } from 'express';
import { flagsmithService } from '../services/flagsmith';

const router = Router();

router.get('/:envKey', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { envKey } = req.params;
    if (!envKey) {
      res.status(400).json({ message: 'Environment key is required', status: 400 });
      return;
    }
    const projectId = Number(req.query.project);
    if (!Number.isInteger(projectId) || projectId <= 0) {
      res.status(400).json({ message: 'A valid project query parameter is required', status: 400 });
      return;
    }
    const featureStates = await flagsmithService.getFeatureStates(envKey, projectId);
    res.json(featureStates);
  } catch (error) {
    next(error);
  }
});

router.put('/:envKey/:featureStateId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { envKey, featureStateId } = req.params;
    const id = parseInt(featureStateId, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: 'Invalid feature state ID', status: 400 });
      return;
    }
    const updatedState = await flagsmithService.updateFeatureState(envKey, id, req.body);
    res.json(updatedState);
  } catch (error) {
    next(error);
  }
});

router.patch('/:envKey/:featureStateId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { envKey, featureStateId } = req.params;
    const id = parseInt(featureStateId, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: 'Invalid feature state ID', status: 400 });
      return;
    }
    const updatedState = await flagsmithService.updateFeatureState(envKey, id, req.body);
    res.json(updatedState);
  } catch (error) {
    next(error);
  }
});

export default router;
