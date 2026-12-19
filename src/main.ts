import { config as loadEnv } from 'dotenv';

// .env must win over stale PM2/shell NODE_ENV (e.g. production on IP-only HTTP deploy).
loadEnv({ override: true });
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';
import { GlobalHttpExceptionFilter } from './common/filters/http-exception.filter';
import { validateEnvironmentAtStartup } from './config/validate-production.config';

async function bootstrap() {
  validateEnvironmentAtStartup();

  const app = await NestFactory.create(AppModule, {
    rawBody: true,
    bodyParser: false,
  });

  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.disable('x-powered-by');
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  app.use(cookieParser());
  app.use(
    json({
      limit: '256kb',
      verify: (req, _res, buf) => {
        const url = req.url ?? '';
        if (
          url.includes('/payments/webhook/') ||
          url.includes('/payments/hdfc/webhook')
        ) {
          (req as { rawBody?: Buffer }).rawBody = buf;
        }
      },
    }),
  );
  app.use(urlencoded({ extended: true, limit: '256kb' }));

  const configService = app.get(ConfigService);
  const frontendUrl = configService.get<string>(
    'frontendUrl',
    'http://localhost:5173',
  );
  const nodeEnv = configService.get<string>('nodeEnv', 'development');
  const isProduction = nodeEnv === 'production';

  const corsOrigins = frontendUrl.includes(',')
    ? frontendUrl.split(',').map((origin) => origin.trim())
    : [frontendUrl, 'http://localhost:5174'];

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      hsts: isProduction
        ? { maxAge: 31_536_000, includeSubDomains: true, preload: true }
        : false,
    }),
  );

  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new GlobalHttpExceptionFilter(isProduction));

  if (!isProduction) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Khelgaon API')
      .setDescription('Khelgaon backend REST API')
      .setVersion('1.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = configService.get<number>('port', 3000);

  await app.listen(port);

  const logger = new Logger('Bootstrap');
  logger.log(`Khelgaon API listening on http://localhost:${port}/api`);
  logger.log(
    `HDFC return URL → http://localhost:${port}/api/payments/hdfc/return`,
  );
}

bootstrap();