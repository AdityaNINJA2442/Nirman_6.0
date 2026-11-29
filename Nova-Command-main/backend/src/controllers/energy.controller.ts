import { Request, Response, NextFunction } from 'express';
import { energyService } from '../services/energy.service';
import { extractAuthContext } from '../middleware/rbac';

export class EnergyController {
  async getDashboard(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scopeMachineId = String(req.query.machineId || 'ALL');
      const data = await energyService.getDashboard(scopeMachineId);
      res.json({
        success: true,
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async uploadReadings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { rows } = req.body || {};
      const auth = extractAuthContext(req);
      const result = await energyService.uploadReadings(rows, auth.name, auth.role);
      res.status(201).json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      if (error?.statusCode === 400) {
        res.status(400).json({
          success: false,
          error: error.message,
          timestamp: new Date().toISOString(),
        });
        return;
      }
      next(error);
    }
  }

  async updateAnomalyStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const { status } = req.body || {};
      const auth = extractAuthContext(req);

      if (!['active', 'acknowledged', 'resolved'].includes(status)) {
        res.status(400).json({
          success: false,
          error: 'Valid status (active, acknowledged, resolved) is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await energyService.updateAnomalyStatus(id, status, auth.name, auth.role);
      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async createWorkOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { anomalyId, machineId, issue, priority } = req.body || {};
      const auth = extractAuthContext(req);
      if (!anomalyId || !machineId || !issue) {
        res.status(400).json({
          success: false,
          error: 'anomalyId, machineId, and issue are required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const wo = await energyService.createWorkOrderFromAnomaly(
        { anomalyId, machineId, issue, priority },
        auth.name,
        auth.role
      );
      res.status(201).json({
        success: true,
        data: wo,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      if (error?.statusCode === 404) {
        res.status(404).json({
          success: false,
          error: error.message,
          timestamp: new Date().toISOString(),
        });
        return;
      }
      next(error);
    }
  }

  async simulateWhatIf(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await energyService.simulateWhatIf(req.body || {});
      res.json({
        success: true,
        data: result,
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

      const result = await energyService.askAssistant(question);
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

export const energyController = new EnergyController();
