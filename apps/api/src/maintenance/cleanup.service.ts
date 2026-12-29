import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { describe } from '../common/api-exception.filter.js';
import { AuthDatabase } from '../database/auth-database.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/**
 * Deletes what expired. Nothing depends on it to be safe: every query checks the dates itself. Two
 * servers doing it together only find less to delete.
 */
@Injectable()
export class CleanupService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(CleanupService.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly db: AuthDatabase) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => {
      this.run().catch((error: unknown) => this.logger.error(describe(error)));
    }, HOUR);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  async run(): Promise<void> {
    const { client } = this.db;
    const now = new Date();
    const lastMonth = new Date(now.getTime() - 30 * DAY);
    await client.rateLimit.deleteMany({ where: { expiresAt: { lt: now } } });
    await client.oAuthReplay.deleteMany({ where: { expiresAt: { lt: now } } });
    await client.authFlow.deleteMany({ where: { expiresAt: { lt: now } } });
    await client.oAuthRequest.deleteMany({ where: { expiresAt: { lt: now } } });
    // A refresh token already used stays while its grant lives, to recognize a second use.
    await client.oAuthToken.deleteMany({ where: { kind: 'access', expiresAt: { lt: now } } });
    await client.oAuthGrant.deleteMany({
      where: { OR: [{ expiresAt: { lt: lastMonth } }, { revokedAt: { lt: lastMonth } }] },
    });
    await client.session.deleteMany({
      where: { OR: [{ expiresAt: { lt: lastMonth } }, { revokedAt: { lt: lastMonth } }] },
    });
  }
}
