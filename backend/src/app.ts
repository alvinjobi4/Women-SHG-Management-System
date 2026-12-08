import express from 'express';
import cors from 'cors';
import apiRoutes from './routes/api.routes.js';

export const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY_HOPS) app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS));
const allowedOrigins = (process.env.CORS_ORIGINS ?? '').split(',').map((value) => value.trim()).filter(Boolean);
app.use(cors({ origin: allowedOrigins }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});

const json = express.json();
app.use((req, res, next) => {
  if (req.method === 'POST' && req.path.replace(/\/$/, '') === '/api/member/requests') return next();
  json(req, res, next);
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    system: 'Women Self-Help Group Management System',
    institution: 'Christ (Deemed to be University) - Service Learning',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api', apiRoutes);
app.use((_req, res) => res.status(404).json({ error: 'Route not found.', code: 'NOT_FOUND' }));

app.use((err: Error & { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err.status === 413) return res.status(413).json({ error: 'Receipt is too large.', code: 'INVALID_RECEIPT' });
  if (err.status === 400) return res.status(400).json({ error: 'Request body is invalid.', code: 'INVALID_INPUT' });
  console.error('Unhandled API error:', err.name);
  return res.status(500).json({ error: 'An unexpected internal server error occurred.', code: 'SERVER_ERROR' });
});
