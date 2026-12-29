import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.module.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { createClient } from './clients.js';
import { assertSafeRole, OUT_OF_AUTHENTICATION } from './roles.js';

/**
 * Accounts, credentials, sessions and OAuth (role `app_auth`). Only `auth`, `oauth` and `maintenance`
 * use it: a business module never needs it, and has no permission on these tables.
 */
@Injectable()
export class AuthDatabase implements OnModuleInit, OnModuleDestroy {
  readonly client: PrismaClient;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.client = createClient(config.DATABASE_URL_AUTH);
  }

  onModuleInit(): Promise<void> {
    return assertSafeRole(this.client, 'DATABASE_URL_AUTH', OUT_OF_AUTHENTICATION);
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }
}
