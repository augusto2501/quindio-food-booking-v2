import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import type { Env } from './shared/config/env.js';
import { ValidationProblem } from './shared/http/validation-problem.js';

/** Los cuerpos JSON más grandes que esto se rechazan (evita abusos de memoria). */
const BODY_LIMIT = '32kb';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    bodyParser: false,
  });
  const config = app.get(ConfigService<Env, true>);

  app.useLogger(app.get(Logger));
  app.set('trust proxy', config.get('TRUST_PROXY_HOPS', { infer: true }));
  app.disable('x-powered-by');
  app.useBodyParser('json', { limit: BODY_LIMIT });
  app.use(cookieParser());
  // Es una API JSON: CSP que no permite cargar nada.
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      crossOriginResourcePolicy: { policy: 'same-origin' },
    }),
  );
  // En producción la web y la API comparten origen (nginx): CORS solo para el servidor de desarrollo.
  if (config.get('NODE_ENV', { infer: true }) === 'development') {
    app.enableCors({ origin: config.get('WEB_ORIGIN', { infer: true }), credentials: true });
  }
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({ exceptionFactory: (issues) => ValidationProblem.fromIssues(issues) }),
  );
  app.enableShutdownHooks();

  await app.listen(config.get('HTTP_PORT', { infer: true }), config.get('HTTP_HOST', { infer: true }));
}

await bootstrap();
