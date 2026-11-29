import { Router, Request, Response, NextFunction } from 'express';
import { energyController } from '../controllers/energy.controller';
import { extractAuthContext } from '../middleware/rbac';

const router = Router();

function checkEnergyReadPermission(req: Request, res: Response, next: NextFunction): void {
  const { role } = extractAuthContext(req);
  if (role === 'HR') {
    res.status(403).json({
      success: false,
      error: 'Access Denied: HR role is not permitted to access plant energy telemetry.',
      timestamp: new Date().toISOString(),
    });
    return;
  }
  next();
}

function checkEnergyWritePermission(req: Request, res: Response, next: NextFunction): void {
  const { role } = extractAuthContext(req);
  if (role === 'HR' || role === 'QUALITY_INSPECTOR') {
    res.status(403).json({
      success: false,
      error: `Access Denied: ${role} role has read-only access to AI Energy Intelligence.`,
      timestamp: new Date().toISOString(),
    });
    return;
  }
  next();
}

router.get('/dashboard', checkEnergyReadPermission, (req, res, next) =>
  energyController.getDashboard(req, res, next)
);
router.post('/upload', checkEnergyWritePermission, (req, res, next) =>
  energyController.uploadReadings(req, res, next)
);
router.patch('/anomalies/:id/status', checkEnergyWritePermission, (req, res, next) =>
  energyController.updateAnomalyStatus(req, res, next)
);
router.post('/create-work-order', checkEnergyWritePermission, (req, res, next) =>
  energyController.createWorkOrder(req, res, next)
);
router.post('/simulate', checkEnergyReadPermission, (req, res, next) =>
  energyController.simulateWhatIf(req, res, next)
);
router.post('/assistant', checkEnergyReadPermission, (req, res, next) =>
  energyController.askAssistant(req, res, next)
);

export default router;
