import express from 'express';
import {
  createAlert,
  createHelpPoint,
  deleteReport,
  listAllAlerts,
  listAllHelpPoints,
  listAllReports,
  listAuditLogs,
  login,
  logout,
  me,
  moderateReport,
  updateAlert,
  updateHelpPoint
} from '../controllers/adminController.js';
import { requireAdmin } from '../middleware/auth.js';

export function createAdminRouter(loginLimiter) {
  const router = express.Router();

  router.post('/login', loginLimiter, login);
  router.post('/logout', logout);

  router.use(requireAdmin);
  router.get('/me', me);
  router.get('/reports', listAllReports);
  router.patch('/reports/:id', moderateReport);
  router.delete('/reports/:id', deleteReport);

  router.get('/alerts', listAllAlerts);
  router.post('/alerts', createAlert);
  router.patch('/alerts/:id', updateAlert);

  router.get('/help-points', listAllHelpPoints);
  router.post('/help-points', createHelpPoint);
  router.patch('/help-points/:id', updateHelpPoint);

  router.get('/audit-logs', listAuditLogs);

  return router;
}
