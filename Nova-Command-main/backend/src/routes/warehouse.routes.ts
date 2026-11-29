import { Router, Request, Response, NextFunction } from 'express';
import { warehouseController } from '../controllers/warehouse.controller';
import { extractAuthContext } from '../middleware/rbac';

const router = Router();

function checkWarehouseReadPermission(req: Request, res: Response, next: NextFunction): void {
  const { role } = extractAuthContext(req);
  if (role === 'HR') {
    res.status(403).json({
      success: false,
      error: 'Access Denied: HR role is not permitted to access AI Warehouse Intelligence.',
      timestamp: new Date().toISOString(),
    });
    return;
  }
  next();
}

function checkWarehouseWritePermission(req: Request, res: Response, next: NextFunction): void {
  const { role } = extractAuthContext(req);
  if (role === 'HR' || role === 'QUALITY_INSPECTOR') {
    res.status(403).json({
      success: false,
      error: `Access Denied: ${role} role has read-only access to AI Warehouse Intelligence.`,
      timestamp: new Date().toISOString(),
    });
    return;
  }
  next();
}

function checkWarehouseDeletePermission(req: Request, res: Response, next: NextFunction): void {
  const { role } = extractAuthContext(req);
  if (role !== 'ADMIN' && role !== 'MANAGER') {
    res.status(403).json({
      success: false,
      error: `Access Denied: Only ADMIN or MANAGER roles may delete warehouse inventory records (current: ${role}).`,
      timestamp: new Date().toISOString(),
    });
    return;
  }
  next();
}

router.get('/dashboard', checkWarehouseReadPermission, (req, res, next) =>
  warehouseController.getDashboard(req, res, next)
);
router.post('/inventory', checkWarehouseWritePermission, (req, res, next) =>
  warehouseController.createProduct(req, res, next)
);
router.patch('/inventory/:id', checkWarehouseWritePermission, (req, res, next) =>
  warehouseController.updateProduct(req, res, next)
);
router.delete('/inventory/:id', checkWarehouseDeletePermission, (req, res, next) =>
  warehouseController.deleteProduct(req, res, next)
);
router.post('/inventory/:id/relocate', checkWarehouseWritePermission, (req, res, next) =>
  warehouseController.relocateProduct(req, res, next)
);
router.post('/inventory/import', checkWarehouseWritePermission, (req, res, next) =>
  warehouseController.importRows(req, res, next)
);
router.post('/simulate', checkWarehouseReadPermission, (req, res, next) =>
  warehouseController.simulateWhatIf(req, res, next)
);
router.post('/assistant', checkWarehouseReadPermission, (req, res, next) =>
  warehouseController.askAssistant(req, res, next)
);

export default router;
