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
    const flags = await flagsmithService.getFlags(envKey);
    res.json(flags);
  } catch (error) {
    next(error);
  }
});

export default router;
