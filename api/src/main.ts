import 'dotenv/config';
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync } from 'fs';
import { join, resolve } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  // rawBody : nécessaire pour vérifier la signature des webhooks GitHub
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  app.setGlobalPrefix('api');
  app.useBodyParser('json', { limit: '5mb' });
  app.set('trust proxy', 1);
  const configuredOrigins = (process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://localhost:5174')
    .split(',')
    .map((s) => s.trim());
  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      if (!origin) return callback(null, true);
      const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
      if (configuredOrigins.includes(origin) || isLocalhost) {
        return callback(null, true);
      }
      return callback(new Error(`Origine CORS non autorisée : ${origin}`), false);
    },
    credentials: true,
  });
  app.use((_req: any, res: any, next: () => void) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  // En production, l'API sert aussi le site React compilé (web/dist).
  const webDist = resolve(process.env.WEB_DIST ?? join(__dirname, '..', '..', 'web', 'dist'));
  if (existsSync(join(webDist, 'index.html'))) {
    app.useStaticAssets(webDist, { index: false });
    const http = app.getHttpAdapter().getInstance();
    http.get(/^\/(?!api\/).*/, (_req: any, res: any) => res.sendFile(join(webDist, 'index.html')));
  }

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  Logger.log(`Portail Dev Shoya prêt sur http://localhost:${port} (API : /api)`, 'Démarrage');
}
bootstrap();
