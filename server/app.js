import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import publicRoutes from './routes/publicRoutes.js';
import alertRoutes from './routes/alertRoutes.js';
import helpPointRoutes from './routes/helpPointRoutes.js';
import routeRoutes from './routes/routeRoutes.js';
import { createReportRouter } from './routes/reportRoutes.js';
import { createAdminRouter } from './routes/adminRoutes.js';
import { createRateLimiters } from './middleware/rateLimiters.js';
import { attachOptionalAdmin } from './middleware/auth.js';
import { serveEvidence } from './controllers/reportController.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();
  const { reportLimiter, loginLimiter, apiLimiter } = createRateLimiters();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );

  const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true
    })
  );

  app.use(express.json({ limit: '256kb' }));
  app.use(express.urlencoded({ extended: false, limit: '256kb' }));
  app.use(cookieParser());
  app.use('/api', apiLimiter);

  app.use('/api', publicRoutes);
  app.use('/api/alerts', alertRoutes);
  app.use('/api/help-points', helpPointRoutes);
  app.use('/api/reports', createReportRouter(reportLimiter));
  app.use('/api/routes', routeRoutes);
  app.get('/api/evidence/:filename', attachOptionalAdmin, serveEvidence);
  app.use('/api/admin', createAdminRouter(loginLimiter));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
