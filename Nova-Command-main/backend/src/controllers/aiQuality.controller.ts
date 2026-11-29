import { Request, Response, NextFunction } from 'express';
import { aiQualityService } from '../services/aiQuality.service';
import { extractAuthContext } from '../middleware/rbac';

export class AiQualityController {
  async getDashboard(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await aiQualityService.getDashboardAndHistory();
      res.json({
        success: true,
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async inspect(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { productId, productCategory, batchNumber, machineId, line, imageDataUrl, passThreshold, rejectThreshold } =
        req.body || {};
      const auth = extractAuthContext(req);

      if (!productId || !productCategory || !batchNumber || !imageDataUrl) {
        res.status(400).json({
          success: false,
          error: 'productId, productCategory, batchNumber, and imageDataUrl are required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await aiQualityService.inspectImage(
        { productId, productCategory, batchNumber, machineId, line, imageDataUrl, passThreshold, rejectThreshold },
        auth.name,
        auth.role
      );

      res.status(201).json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      if (error?.statusCode === 400 || error?.statusCode === 503) {
        res.status(error.statusCode).json({
          success: false,
          code: error.code,
          error: error.message,
          timestamp: new Date().toISOString(),
        });
        return;
      }
      next(error);
    }
  }

  async inspectDemoSample(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { sampleKey, productId, productCategory, batchNumber, machineId, line, passThreshold, rejectThreshold } =
        req.body || {};
      const auth = extractAuthContext(req);

      if (!['impeller_scratch', 'flange_crack', 'cylinder_pass'].includes(sampleKey)) {
        res.status(400).json({
          success: false,
          error: 'Valid sampleKey is required (impeller_scratch, flange_crack, cylinder_pass).',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await aiQualityService.inspectDemoSample(
        { sampleKey, productId, productCategory, batchNumber, machineId, line, passThreshold, rejectThreshold },
        auth.name,
        auth.role
      );

      res.status(201).json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async overrideDecision(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const { finalDecision, correctionNotes } = req.body || {};
      const auth = extractAuthContext(req);

      if (!['PASS', 'NEEDS_REVIEW', 'REJECT'].includes(finalDecision)) {
        res.status(400).json({
          success: false,
          error: 'Valid finalDecision (PASS, NEEDS_REVIEW, REJECT) is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await aiQualityService.overrideDecision(
        id,
        finalDecision,
        String(correctionNotes || ''),
        auth.name,
        auth.role
      );

      res.json({
        success: true,
        data: result,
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

  async syncToQuality(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const auth = extractAuthContext(req);
      const result = await aiQualityService.syncToQualityModule(id, auth.name, auth.role);
      res.status(201).json({
        success: true,
        data: result,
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

      const result = await aiQualityService.askAssistant(question);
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

export const aiQualityController = new AiQualityController();
