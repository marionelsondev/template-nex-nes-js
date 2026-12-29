import { Global, Module } from '@nestjs/common';
import { AuthDatabase } from './auth-database.js';
import { TenantDatabase } from './tenant-database.js';

@Global()
@Module({ providers: [TenantDatabase, AuthDatabase], exports: [TenantDatabase, AuthDatabase] })
export class DatabaseModule {}
