import { Controller, Get, Logger, ServiceUnavailableException } from '@nestjs/common';
import { Public } from '../access/decorators.js';
import { describe } from '../common/api-exception.filter.js';
import { AuthDatabase } from '../database/auth-database.js';
import { TenantDatabase } from '../database/tenant-database.js';

@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    private readonly tenants: TenantDatabase,
    private readonly auth: AuthDatabase,
  ) {}

  @Public()
  @Get()
  async check(): Promise<{ status: 'ok' }> {
    try {
      await Promise.all([this.tenants.ping(), this.auth.client.$queryRaw`SELECT 1`]);
    } catch (error) {
      this.logger.error(describe(error));
      throw new ServiceUnavailableException();
    }
    return { status: 'ok' };
  }
}
