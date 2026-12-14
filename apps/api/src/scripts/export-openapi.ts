import { writeFileSync } from 'fs';
import { join } from 'path';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '../app.module';
import { buildOpenApiDocument, configureApp } from '../app.setup';

async function exportOpenApi(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
  configureApp(app);
  const target = process.argv[2] ?? join(process.cwd(), 'openapi.json');
  writeFileSync(target, JSON.stringify(buildOpenApiDocument(app), null, 2));
  await app.close();
}

exportOpenApi();
