import express from 'express';
import { listPublicHelpPoints } from '../controllers/helpPointController.js';

const router = express.Router();
router.get('/', listPublicHelpPoints);

export default router;
