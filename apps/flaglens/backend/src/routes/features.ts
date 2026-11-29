import { Router, Request, Response, NextFunction } from 'express';
import { flagsmithService } from '../services/flagsmith';

const router = Router();

router.get('/:projectId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const projectId = parseInt(req.params.projectId, 10);
    if (isNaN(projectId)) {
      res.status(400).json({ message: 'Invalid project ID', status: 400 });
      return;
    }
    const features = await flagsmithService.getFeatures(projectId);
    res.json(features);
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

export default router;
