import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { corsOrigins, env } from './env';
import { prisma } from './db';
import { errorHandler, notFound } from './lib/http';
import { imageDir } from './lib/uploads';
import { authRouter } from './routes/auth';
import { publicRouter } from './routes/public';
import { jobsRouter } from './routes/jobs';
import { adminRouter } from './routes/admin';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Behind Nginx in production: trust the first proxy hop for req.ip.
  app.set('trust proxy', 1);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || corsOrigins.includes(origin)),
      credentials: false,
    }),
  );
  app.use(express.json({ limit: '200kb' }));

  const isTest = env.NODE_ENV === 'test';
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false, skip: () => isTest }));
  // Per-IP OTP limit (per-number limit of 3 / 10 min is enforced in the route).
  app.use('/api/auth/otp', rateLimit({ windowMs: 10 * 60_000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false, skip: () => isTest }));

  // Only property photos are public. Resumes and reports are never served statically.
  app.use('/media/property-images', express.static(imageDir, { fallthrough: false, index: false, maxAge: '7d' }));

  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ok', db: 'ok', time: new Date().toISOString() });
    } catch {
      res.status(503).json({ status: 'degraded', db: 'down' });
    }
  });

  app.use('/api/auth', authRouter);
  app.use('/api/jobs', jobsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api', publicRouter);

  app.use((_req, _res, next) => next(notFound('Route not found')));
  app.use(errorHandler);
  return app;
}
