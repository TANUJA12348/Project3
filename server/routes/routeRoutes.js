import express from 'express';
import { suggestRoute } from '../controllers/routeController.js';

const router = express.Router();
router.post('/suggest', suggestRoute);

export default router;
