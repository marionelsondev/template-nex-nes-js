import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { InvalidEnvironmentError, parseConfig } from './config/env.js';
import { loadRootEnv } from './config/load-env.js';

async function start(): Promise<void> {
  loadRootEnv();
  // Before Nest, so a missing variable is a clean message.
  const { API_PORT } = parseConfig(process.env);
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    bodyParser: false,
  });
  configureApp(app);
  await app.listen(API_PORT);
  app.get(Logger).log(`API na porta ${API_PORT}`, 'Bootstrap');
}

start().catch((error: unknown) => {
  console.error(error instanceof InvalidEnvironmentError ? error.message : error);
  process.exit(1);
});
