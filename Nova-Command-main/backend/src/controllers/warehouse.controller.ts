import { Request, Response, NextFunction } from 'express';
import { warehouseService } from '../services/warehouse.service';
import { extractAuthContext } from '../middleware/rbac';

export class WarehouseController {
  async getDashboard(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await warehouseService.getDashboard();
      res.json({ success: true, data, timestamp: new Date().toISOString() });
    } catch (err) {
      next(err);
    }
  }

  async createProduct(req: Request, res: Response, next: NextFunction) {
    try {
      const user = extractAuthContext(req);
      const result = await warehouseService.createInventoryProduct(req.body || {}, user.name);
      res.status(201).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err) {
      next(err);
    }
  }

  async updateProduct(req: Request, res: Response, next: NextFunction) {
    try {
      const user = extractAuthContext(req);
      const result = await warehouseService.updateInventoryProduct(
        String(req.params.id),
        req.body || {},
        user.name
      );
      res.json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err) {
      next(err);
    }
  }

  async deleteProduct(req: Request, res: Response, next: NextFunction) {
    try {
      const user = extractAuthContext(req);
      const result = await warehouseService.deleteInventoryProduct(
        String(req.params.id),
        user.name
      );
      res.json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err) {
      next(err);
    }
  }

  async relocateProduct(req: Request, res: Response, next: NextFunction) {
    try {
      const user = extractAuthContext(req);
      const targetLocationId = String(req.body?.locationId || '').trim();
      if (!targetLocationId) {
        res.status(400).json({
          success: false,
          error: 'Target locationId is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const result = await warehouseService.relocateProduct(
        String(req.params.id),
        targetLocationId,
        user.name
      );
      res.json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err) {
      next(err);
    }
  }

  async importRows(req: Request, res: Response, next: NextFunction) {
    try {
      const user = extractAuthContext(req);
      const result = await warehouseService.importInventoryRows(
        Array.isArray(req.body?.rows) ? req.body.rows : [],
        user.name
      );
      res.status(201).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err) {
      next(err);
    }
  }

  async simulateWhatIf(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await warehouseService.simulateWhatIf(req.body || {});
      res.json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err) {
      next(err);
    }
  }

  async askAssistant(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await warehouseService.askAssistant(req.body?.question || '');
      res.json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err) {
      next(err);
    }
  }
}

export const warehouseController = new WarehouseController();
