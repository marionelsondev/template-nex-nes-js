import { Injectable } from '@nestjs/common';
import type { CreateItemBody, ItemStatus, ItemView, UpdateItemBody } from '@app/shared';
import { ApiError } from '../common/api-error.js';
import { requireTenantScope } from '../database/context.js';
import { TenantDatabase } from '../database/tenant-database.js';
import type { Item } from '../generated/prisma/client.js';

const LIMIT = 500;

const toView = (item: Item): ItemView => ({
  id: item.id,
  title: item.title,
  status: item.status as ItemStatus,
  createdAt: item.createdAt.toISOString(),
  updatedAt: item.updatedAt.toISOString(),
});

@Injectable()
export class ItemsService {
  constructor(private readonly db: TenantDatabase) {}

  /** There is no filter by tenant to remember: `withTenant` puts it in every query. */
  async list(): Promise<ItemView[]> {
    const items = await this.db.withTenant((tx) =>
      tx.item.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: LIMIT }),
    );
    return items.map(toView);
  }

  async create(body: CreateItemBody): Promise<ItemView> {
    const { tenantId, userId } = requireTenantScope();
    return toView(
      await this.db.withTenant((tx) =>
        tx.item.create({ data: { ...body, tenantId, createdByUserId: userId } }),
      ),
    );
  }

  async update(id: string, body: UpdateItemBody): Promise<ItemView> {
    const [item] = await this.db.withTenant((tx) =>
      tx.item.updateManyAndReturn({ where: { id }, data: body }),
    );
    if (!item) throw new ApiError('not_found');
    return toView(item);
  }

  async remove(id: string): Promise<void> {
    const { count } = await this.db.withTenant((tx) => tx.item.deleteMany({ where: { id } }));
    if (!count) throw new ApiError('not_found');
  }
}
