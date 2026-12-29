import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import {
  type AppView,
  type CreateAppBody,
  createAppBodySchema,
  type CreatedApp,
} from '@app/shared';
import { Requires, StepUp } from '../access/decorators.js';
import { IdPipe, ZodPipe } from '../common/zod.pipe.js';
import { AppsService } from './apps.service.js';

@Controller('tenant/apps')
export class AppsController {
  constructor(private readonly apps: AppsService) {}

  @Requires('read', 'apps')
  @Get()
  list(): Promise<AppView[]> {
    return this.apps.list();
  }

  @Requires('create', 'apps')
  @StepUp()
  @Post()
  create(@Body(new ZodPipe(createAppBodySchema)) body: CreateAppBody): Promise<CreatedApp> {
    return this.apps.create(body);
  }

  @Requires('delete', 'apps')
  @StepUp()
  @HttpCode(204)
  @Delete(':id')
  remove(@Param('id', IdPipe) id: string): Promise<void> {
    return this.apps.remove(id);
  }
}
