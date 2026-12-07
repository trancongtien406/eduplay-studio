import 'reflect-metadata';
import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { json } from 'express';
import { ZodError } from 'zod';
import { AppModule } from './app.module.js';
import { loadSecrets } from './common/secrets.js';

@Catch(ZodError)
class ZodFilter implements ExceptionFilter {
  catch(exception: ZodError, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    response.status(400).json({
      error: 'INVALID_PAYLOAD',
      message: exception.issues[0]?.message ?? 'Dữ liệu không hợp lệ',
    });
  }
}

async function bootstrap(): Promise<void> {
  await loadSecrets();
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.setGlobalPrefix('v1');
  const http = app.getHttpAdapter().getInstance() as {
    set: (key: string, value: number) => void;
    disable: (key: string) => void;
  };
  http.set('trust proxy', 1);
  http.disable('x-powered-by');
  app.use(json({ limit: '12mb' }));
  app.use(cookieParser());
  app.enableCors({
    origin: [process.env.WEB_ORIGIN || 'http://localhost:8080', 'http://localhost:3000'],
    credentials: true,
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)) return next();
    if (
      req.path.startsWith('/v1/auth/login') ||
      req.path.startsWith('/v1/auth/signup') ||
      req.path === '/v1/sessions/join'
    )
      return next();
    if (req.header('authorization')?.startsWith('Bearer ')) return next();
    if (!req.cookies?.ep_session) return next();
    const csrf = req.cookies?.ep_csrf;
    if (!csrf || req.header('x-csrf-token') !== csrf) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Thiếu mã CSRF' });
      return;
    }
    next();
  });
  app.useGlobalFilters(new ZodFilter());
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 4000), '0.0.0.0');
}

void bootstrap();

export { HttpException };
