import { Router } from 'express';
import {
  getMlOverview,
  evaluateMachineMl,
  classifyMaterialMl,
  getGeneralMaterialsMl,
  getMlAlertStatus,
  resetMlCooldown,
} from '../controllers/ml.controller';

const router = Router();

router.get('/overview', getMlOverview);
router.post('/evaluate', evaluateMachineMl);
router.post('/material/classify', classifyMaterialMl);
router.get('/materials/general', getGeneralMaterialsMl);
router.get('/alerts/status', getMlAlertStatus);
router.post('/alerts/reset', resetMlCooldown);

export default router;
