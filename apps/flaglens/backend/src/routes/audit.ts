import { Router, Request, Response, NextFunction } from 'express';
import { flagsmithService } from '../services/flagsmith';

const router = Router();

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const projectId = req.query.projectId as string | undefined;
    if (!projectId) {
      res.status(400).json({ message: 'projectId query parameter is required', status: 400 });
      return;
    }
    const id = parseInt(projectId, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: 'Invalid projectId', status: 400 });
      return;
    }
    const auditLogs = await flagsmithService.getAuditLogs(id);
    res.json(auditLogs);
  } catch (error) {
    next(error);
  }
});

router.get('/:projectId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseInt(req.params.projectId, 10);
    if (isNaN(id)) {
      res.status(400).json({ message: 'Invalid projectId', status: 400 });
      return;
    }
    const auditLogs = await flagsmithService.getAuditLogs(id);
    res.json(auditLogs);
  } catch (error) {
    next(error);
  }
});

export default router;
