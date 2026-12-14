import cors from 'cors';
import express, { Express } from 'express';
import { errorHandler, notFoundHandler } from './api/middleware';
import { createApiRouter } from './api/routes';
import { AppContainer } from './container';

/** Express uygulamasını kurar. HTTP sunucusundan ayrı tutulduğu için testlerde doğrudan kullanılabilir. */
export function createApp(container: AppContainer): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(cors({ origin: container.config.clientOrigin }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', createApiRouter(container));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
