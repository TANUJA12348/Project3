import express from 'express';
import { listPublicAlerts } from '../controllers/alertController.js';

const router = express.Router();
router.get('/', listPublicAlerts);

export default router;
