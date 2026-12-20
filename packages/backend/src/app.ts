import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { config, type AppConfig } from './config.js';
import { requestLogger } from './middleware/logger.js';
import { errorHandler, AppError } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.router.js';
import { repositoriesRouter } from './routes/repositories.router.js';
import { analysisRouter } from './routes/analysis.router.js';
import { githubAccountRouter } from './routes/github.account.router.js';
import { monitoringRouter } from './routes/monitoring.router.js';
import { aiRouter } from './routes/ai.router.js';
import { aiChatRouter } from './routes/ai-chat.router.js';
import { awsRouter } from './routes/aws.router.js';
import { demoRouter } from './routes/demo.router.js';
import { settingsRouter } from './routes/settings.router.js';
import { codeStudioRouter } from './modules/code-studio/code-studio.router.js';
import { ollamaManagementRouter } from './modules/ollama-management/ollama-management.router.js';

export function createApp(customConfig?: Partial<AppConfig>): express.Application {
  const activeConfig: AppConfig = { ...config, ...customConfig };
  const app = express();

  // Security headers with production CSP
  app.use(helmet({
    contentSecurityPolicy: activeConfig.nodeEnv === 'production' ? {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdn.jsdelivr.net'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdn.jsdelivr.net'],
        workerSrc: ["'self'", 'blob:'],
        imgSrc: ["'self'", 'data:', 'https://github.com', 'https://avatars.githubusercontent.com'],
        connectSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        frameSrc: ["'self'", 'https://www.linkedin.com']
      }
    } : false
  }));

  // CORS
  app.use(cors({
    origin: activeConfig.corsOrigin,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  }));

  // Request parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Request logger
  app.use(requestLogger);

  // Mount API routers
  app.use('/api', healthRouter);
  app.use('/api', repositoriesRouter);
  app.use('/api', analysisRouter);
  app.use('/api', githubAccountRouter);
  app.use('/api', monitoringRouter);
  app.use('/api', aiRouter);
  app.use('/api', aiChatRouter);
  app.use('/api', ollamaManagementRouter);
  app.use('/api', awsRouter);
  app.use('/api', demoRouter);
  app.use('/api', settingsRouter);
  app.use('/api/code-studio', codeStudioRouter);

  // Serve static frontend files in production if dist directory exists
  const frontendDist = activeConfig.frontendDistPath;
  if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist));

    // Client-side SPA fallback (excluding /api routes)
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  // Handle 404 for unhandled API endpoints or missing resources
  app.use((_req, _res, next) => {
    next(new AppError('The requested endpoint was not found.', 404, 'NOT_FOUND'));
  });

  // Centralized error handler
  app.use(errorHandler);

  return app;
}

export const app = createApp();
