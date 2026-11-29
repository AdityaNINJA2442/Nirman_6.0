import { Request, Response, NextFunction } from 'express';
import { mlService } from '../services/ml.service';

export const getMlOverview = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await mlService.invoke('overview');
    res.json({ success: true, data, timestamp: new Date().toISOString() });
  } catch (err) {
    next(err);
  }
};

export const evaluateMachineMl = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await mlService.invoke('evaluate_machine', req.body || {});
    res.json({ success: true, data, timestamp: new Date().toISOString() });
  } catch (err) {
    next(err);
  }
};

export const classifyMaterialMl = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await mlService.invoke('classify_material', req.body || {});
    res.json({ success: true, data, timestamp: new Date().toISOString() });
  } catch (err) {
    next(err);
  }
};

export const getGeneralMaterialsMl = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await mlService.invoke('general_materials');
    res.json({ success: true, data, timestamp: new Date().toISOString() });
  } catch (err) {
    next(err);
  }
};

export const getMlAlertStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = Number(req.query.limit || 25);
    const data = await mlService.invoke('alert_status', { limit });
    res.json({ success: true, data, timestamp: new Date().toISOString() });
  } catch (err) {
    next(err);
  }
};

export const resetMlCooldown = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const machineId = typeof req.query.machine_id === 'string' ? req.query.machine_id : req.body?.machine_id;
    const data = await mlService.invoke('reset_cooldown', { machine_id: machineId || null });
    res.json({ success: true, data, timestamp: new Date().toISOString() });
  } catch (err) {
    next(err);
  }
};
