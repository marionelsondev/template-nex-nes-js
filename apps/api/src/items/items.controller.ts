import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import {
  type CreateItemBody,
  createItemBodySchema,
  type ItemView,
  type UpdateItemBody,
  updateItemBodySchema,
} from '@app/shared';
import { AllowApps, Requires } from '../access/decorators.js';
import { IdPipe, ZodPipe } from '../common/zod.pipe.js';
import { ItemsService } from './items.service.js';

/** Example of a business module: copy this folder to start another. */
@Controller('items')
export class ItemsController {
  constructor(private readonly items: ItemsService) {}

  @Requires('read', 'items')
  @AllowApps('items:read')
  @Get()
  list(): Promise<ItemView[]> {
    return this.items.list();
  }

  @Requires('create', 'items')
  @AllowApps('items:write')
  @Post()
  create(@Body(new ZodPipe(createItemBodySchema)) body: CreateItemBody): Promise<ItemView> {
    return this.items.create(body);
  }

  @Requires('update', 'items')
  @AllowApps('items:write')
  @Patch(':id')
  update(
    @Param('id', IdPipe) id: string,
    @Body(new ZodPipe(updateItemBodySchema)) body: UpdateItemBody,
  ): Promise<ItemView> {
    return this.items.update(id, body);
  }

  @Requires('delete', 'items')
  @AllowApps('items:write')
  @HttpCode(204)
  @Delete(':id')
  remove(@Param('id', IdPipe) id: string): Promise<void> {
    return this.items.remove(id);
  }
}
