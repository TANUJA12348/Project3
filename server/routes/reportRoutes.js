import express from 'express';
import {
  createReport,
  getPublicReportByCode,
  listPublicReports
} from '../controllers/reportController.js';
import { evidenceUpload } from '../middleware/upload.js';

export function createReportRouter(reportLimiter) {
  const router = express.Router();
  router.get('/', listPublicReports);
  router.get('/:codeOrId', getPublicReportByCode);
  router.post('/', reportLimiter, evidenceUpload.single('evidence'), createReport);
  return router;
}
