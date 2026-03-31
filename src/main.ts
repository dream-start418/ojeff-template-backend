import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:6021';
  app.enableCors({
    origin: corsOrigin.includes(',')
      ? corsOrigin.split(',').map((s) => s.trim())
      : corsOrigin,
    credentials: true,
  });
  await app.listen(process.env.PORT ?? 4000);
  console.log(`Server is running on port ${process.env.PORT ?? 4000}`);
}
bootstrap();
