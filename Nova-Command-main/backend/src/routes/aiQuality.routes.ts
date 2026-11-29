import { Router, Request, Response, NextFunction } from 'express';
import { aiQualityController } from '../controllers/aiQuality.controller';
import { checkQualityPermission, extractAuthContext } from '../middleware/rbac';

const router = Router();

function checkAiQualityWritePermission(req: Request, res: Response, next: NextFunction): void {
  const { role } = extractAuthContext(req);
  if (role === 'HR') {
    res.status(403).json({
      success: false,
      error: 'Access Denied: HR role is not permitted to perform quality inspections or override inspection decisions.',
      timestamp: new Date().toISOString(),
    });
    return;
  }
  checkQualityPermission(req, res, next);
}

router.get('/dashboard', (req, res, next) => aiQualityController.getDashboard(req, res, next));
router.post('/inspect', checkAiQualityWritePermission, (req, res, next) =>
  aiQualityController.inspect(req, res, next)
);
router.post('/inspect-demo', checkAiQualityWritePermission, (req, res, next) =>
  aiQualityController.inspectDemoSample(req, res, next)
);
router.patch('/inspections/:id/decision', checkAiQualityWritePermission, (req, res, next) =>
  aiQualityController.overrideDecision(req, res, next)
);
router.post('/inspections/:id/sync-quality', checkAiQualityWritePermission, (req, res, next) =>
  aiQualityController.syncToQuality(req, res, next)
);
router.post('/assistant', (req, res, next) => aiQualityController.askAssistant(req, res, next));

export default router;
