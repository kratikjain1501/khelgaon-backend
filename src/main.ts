import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });

  const configService = app.get(ConfigService);
  const frontendUrl = configService.get<string>(
    'frontendUrl',
    'http://localhost:5173',
  );
  const corsOrigins = frontendUrl.includes(',')
    ? frontendUrl.split(',').map((origin) => origin.trim())
    : [frontendUrl, 'http://localhost:5174'];

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const nodeEnv = configService.get<string>('nodeEnv', 'development');

  if (nodeEnv !== 'production') {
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
