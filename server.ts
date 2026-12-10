import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';

import { initDatabase, UPLOADS_DIR } from './server/db.ts';
import { ensureEnvAdminUser } from './server/auth.ts';
import publicAndAuthRouter from './server/routes/publicAndAuth.ts';
import adminRouter from './server/routes/admin.ts';
import principalAndStaffRouter from './server/routes/principalAndStaff.ts';
import studentAndExamRouter from './server/routes/studentAndExam.ts';
import offlineExaminationRouter from './server/routes/offlineExamination.ts';
import examStudentRecordsRouter from './server/routes/examStudentRecords.ts';
import examMarksRouter from './server/routes/examMarks.ts';
import resultManagementRouter from './server/routes/resultManagement.ts';
import examDocumentsRouter from './server/routes/examDocuments.ts';
import academicSessionRouter from './server/routes/academicSession.ts';

async function startServer() {
  initDatabase();
  ensureEnvAdminUser();
  const app = express();
  const PORT = Number(process.env.PORT || 3000);
  if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error('Invalid PORT');
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Legacy uploads only. Never mount data/ or exam-documents/ as static files.
  app.get('/uploads/:filename', (req, res) => {
    const requested = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|pdf)$/i.test(requested)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    const root = path.resolve(UPLOADS_DIR);
    const resolvedPath = path.resolve(root, requested);
    if (!resolvedPath.startsWith(root + path.sep) || !fs.existsSync(resolvedPath) || !fs.lstatSync(resolvedPath).isFile()) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(resolvedPath);
  });
  app.use('/uploads', (_req, res) => { res.status(404).json({ error: 'File not found.' }); });
  app.use('/data', (_req, res) => { res.sendStatus(404); });
  app.use('/exam-documents', (_req, res) => { res.sendStatus(404); });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', publicAndAuthRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api', principalAndStaffRouter);
  app.use('/api', studentAndExamRouter);

  // Examination APIs must be registered before the API 404 handler.
  app.use('/api', offlineExaminationRouter);
  app.use('/api', examStudentRecordsRouter);
  app.use('/api', examMarksRouter);
  app.use('/api', resultManagementRouter);
  app.use('/api', examDocumentsRouter);
  app.use('/api', academicSessionRouter);
  app.use('/api', (_req, res) => { res.status(404).json({ error: 'API endpoint not found.' }); });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/data/**', '**/server/**', '**/server.ts', '**/exam-documents/**', '**/*.db', '**/*.db-*', '**/*.sqlite', '**/*.sqlite-*'] } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || !req.accepts('html')) { next(); return; }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }
  app.use((_req, res) => { res.status(404).json({ error: 'Not found.' }); });
  app.use((err: Error & { code?: string; status?: number }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) { next(err); return; }
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : err.code?.startsWith('LIMIT_') ? 400 : Number.isInteger(err.status) && err.status! >= 400 && err.status! < 500 ? err.status! : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 413 ? 'Upload too large.' : status === 500 ? 'Internal server error.' : 'Invalid request.' });
  });
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ROY SCHOOL Portal running at http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});