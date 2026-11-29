import { Router, Request, Response, NextFunction } from 'express';
import { flagsmithService } from '../services/flagsmith';

const router = Router();

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const organisations = await flagsmithService.getOrganisations();
    res.json(organisations);
  } catch (error) {
    next(error);
  }
});

export default router;
