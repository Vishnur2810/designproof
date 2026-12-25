import path from 'node:path';
import fs from 'node:fs';
import express, { Router } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { prisma } from './lib/prisma';
import { AppError, errorHandler } from './lib/errors';
import { authRouter } from './routes/auth';
import { clientsRouter } from './routes/clients';
import { projectsRouter } from './routes/projects';
import { reportsRouter } from './routes/reports';
import { reviewsRouter } from './routes/reviews';

export const app = express();
// One proxy (Render) sits in front in production. The sign-in limit needs the visitor's real address.
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

// Files are fetched with the sign-in token, then shown from memory (blob:). PDF pages are drawn in a worker.
app.use(helmet({ contentSecurityPolicy: { directives: { 'img-src': ["'self'", 'data:', 'blob:'], 'worker-src': ["'self'", 'blob:'] } } }));
app.use(cors({ origin: (process.env.CORS_ORIGIN ?? '').split(',').map((o) => o.trim()).filter(Boolean), exposedHeaders: ['Content-Disposition'] }));
app.use(express.json({ limit: '200kb' }));

const api = Router();
api.get('/health', async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: 'ok' });
});
// authRouter holds the sign-in route, then requires a valid token for everything registered after it.
api.use(authRouter, clientsRouter, projectsRouter, reviewsRouter, reportsRouter);
api.use(() => { throw new AppError(404, 'This address does not exist.'); });
app.use('/api', api);

// In production the same server also sends the built frontend.
const site = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(path.join(site, 'index.html'))) {
  app.use(express.static(site));
  app.get('/{*path}', (_req, res) => { res.sendFile(path.join(site, 'index.html')); });
}

app.use(errorHandler);
