import express from 'express';
import { PILOT_AREAS } from '../config/areas.js';
import { Alert } from '../models/Alert.js';
import { HelpPoint } from '../models/HelpPoint.js';
import { Report } from '../models/Report.js';

const router = express.Router();

router.get('/health', async (_req, res) => {
  try {
    const [activeAlerts, verifiedHelpPoints, verifiedReports] = await Promise.all([
      Alert.countDocuments({ status: 'active', expiresAt: { $gt: new Date() } }),
      HelpPoint.countDocuments({ status: 'verified' }),
      Report.countDocuments({ status: 'verified' })
    ]);
    res.json({
      status: 'ok',
      service: 'SafeRoute API',
      timestamp: new Date().toISOString(),
      counts: { activeAlerts, verifiedHelpPoints, verifiedReports }
    });
  } catch {
    res.status(503).json({ status: 'degraded', error: 'Database unavailable.' });
  }
});

router.get('/areas', (_req, res) => {
  res.json({
    demoNotice: 'Demo / not for real emergency use — sample pilot areas and sample contacts.',
    areas: PILOT_AREAS
  });
});

export default router;
