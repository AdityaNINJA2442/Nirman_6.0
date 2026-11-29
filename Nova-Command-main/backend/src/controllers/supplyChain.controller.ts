import { Request, Response, NextFunction } from 'express';
import { supplyChainService } from '../services/supplyChain.service';
import { extractAuthContext } from '../middleware/rbac';

export class SupplyChainController {
  async getDashboard(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await supplyChainService.getDashboardSummary();
      res.json({
        success: true,
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async simulate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { scenarioType, supplierId, itemId, delayDays, demandIncreasePct, shortagePct, switchToAlternative } =
        req.body || {};

      if (
        !['supplier_delay', 'demand_surge', 'inventory_shortage', 'supplier_unavailable'].includes(scenarioType)
      ) {
        res.status(400).json({
          success: false,
          error: 'Valid scenarioType is required (supplier_delay, demand_surge, inventory_shortage, supplier_unavailable).',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await supplyChainService.simulateScenario({
        scenarioType,
        supplierId,
        itemId,
        delayDays,
        demandIncreasePct,
        shortagePct,
        switchToAlternative,
      });

      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async updateDisruptionStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const { status } = req.body || {};
      const auth = extractAuthContext(req);

      if (!['active', 'monitoring', 'mitigated'].includes(status)) {
        res.status(400).json({
          success: false,
          error: 'Valid status (active, monitoring, mitigated) is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await supplyChainService.updateDisruptionStatus(id, status, auth.name, auth.role);
      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async importDataset(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { datasetType, rows } = req.body || {};
      const auth = extractAuthContext(req);

      if (!['inventory', 'suppliers', 'purchase_orders', 'demand_history'].includes(datasetType)) {
        res.status(400).json({
          success: false,
          error: 'Valid datasetType (inventory, suppliers, purchase_orders, demand_history) is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (!Array.isArray(rows) || rows.length === 0) {
        res.status(400).json({
          success: false,
          error: 'Non-empty rows array is required for import.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await supplyChainService.importDataset(datasetType, rows, auth.name, auth.role);
      res.status(201).json({
        success: true,
        data: result,
        message: `Imported ${result.importedCount} records into ${datasetType}.`,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async askAssistant(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { question } = req.body || {};
      if (!question || typeof question !== 'string' || !question.trim()) {
        res.status(400).json({
          success: false,
          error: 'Question text is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await supplyChainService.askAssistant(question);
      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      if (error?.statusCode === 503) {
        res.status(503).json({
          success: false,
          error: error.message,
          timestamp: new Date().toISOString(),
        });
        return;
      }
      next(error);
    }
  }
}

export const supplyChainController = new SupplyChainController();
