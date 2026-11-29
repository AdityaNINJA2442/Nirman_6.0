import { Router, Request, Response, NextFunction } from 'express';
import { supplyChainController } from '../controllers/supplyChain.controller';
import { checkInventoryPermission, extractAuthContext } from '../middleware/rbac';

const router = Router();

function checkSupplyChainWritePermission(req: Request, res: Response, next: NextFunction): void {
  const { role } = extractAuthContext(req);
  if (role === 'HR') {
    res.status(403).json({
      success: false,
      error: 'Access Denied: HR role is not permitted to modify supply chain data.',
      timestamp: new Date().toISOString(),
    });
    return;
  }
  checkInventoryPermission(req, res, next);
}

router.get('/dashboard', (req, res, next) => supplyChainController.getDashboard(req, res, next));
router.post('/simulate', (req, res, next) => supplyChainController.simulate(req, res, next));
router.patch('/disruptions/:id/status', checkSupplyChainWritePermission, (req, res, next) =>
  supplyChainController.updateDisruptionStatus(req, res, next)
);
router.post('/import', checkSupplyChainWritePermission, (req, res, next) =>
  supplyChainController.importDataset(req, res, next)
);
router.post('/assistant', (req, res, next) => supplyChainController.askAssistant(req, res, next));

export default router;
