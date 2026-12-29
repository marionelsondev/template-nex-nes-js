import { Prisma, type PrismaClient } from '../generated/prisma/client.js';

export class UnsafeDatabaseRoleError extends Error {
  override name = 'UnsafeDatabaseRoleError';
}

interface RoleReport {
  role: string;
  superuser: boolean;
  bypassrls: boolean;
  owns: boolean;
  reaches: string[];
  unprotected: string[];
}

const HAS_TENANT = Prisma.sql`EXISTS (
  SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped)`;

// Rules and not lists of tables: a table created tomorrow is already on the right side.

/** What `app_runtime` must not touch: all without a tenant, except three columns of who the people are. */
export const OUT_OF_BUSINESS = Prisma.sql`
  NOT ${HAS_TENANT} AND c.relname <> 'tenants' AND (
    c.relname <> 'users'
    OR has_any_column_privilege(c.oid, 'INSERT, UPDATE')
    OR has_table_privilege(c.oid, 'DELETE, TRUNCATE')
    OR EXISTS (
      SELECT 1 FROM pg_attribute a
      WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
        AND a.attname NOT IN ('id', 'name', 'email') AND has_column_privilege(c.oid, a.attnum, 'SELECT')
    )
  )`;

/** What `app_auth` must not touch: the tenants and all that has one. */
export const OUT_OF_AUTHENTICATION = Prisma.sql`(${HAS_TENANT} OR c.relname = 'tenants')`;

/**
 * The isolation between tenants, and between business code and credentials, is worth nothing if the API
 * connects with the wrong role (such as the one of the migrations). It refuses to start instead.
 */
export async function assertSafeRole(
  client: PrismaClient,
  variable: string,
  forbidden: Prisma.Sql,
): Promise<void> {
  const [report] = await client.$queryRaw<RoleReport[]>`
    SELECT
      r.rolname::text AS role,
      r.rolsuper AS superuser,
      r.rolbypassrls AS bypassrls,
      EXISTS (
        SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND pg_has_role(current_user, c.relowner, 'MEMBER')
      ) AS owns,
      ARRAY(
        SELECT c.relname::text FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND (${forbidden})
          AND (has_any_column_privilege(c.oid, 'SELECT, INSERT, UPDATE')
            OR has_table_privilege(c.oid, 'DELETE, TRUNCATE'))
        ORDER BY 1
      ) AS reaches,
      ARRAY(
        SELECT c.relname::text FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND (${HAS_TENANT} OR c.relname IN ('tenants', 'users'))
          AND NOT (c.relrowsecurity AND c.relforcerowsecurity)
        ORDER BY 1
      ) AS unprotected
    FROM pg_roles r WHERE r.rolname = current_user`;
  const problems = [
    !report && 'role not found',
    report?.superuser && 'is a superuser',
    report?.bypassrls && 'has BYPASSRLS',
    report?.owns && 'owns the tables (is it the address of the migrations?)',
    report?.reaches.length && `can reach ${report.reaches.join(', ')}`,
    report?.unprotected.length && `has no row level security on ${report.unprotected.join(', ')}`,
  ].filter(Boolean);
  if (problems.length)
    throw new UnsafeDatabaseRoleError(
      `${variable} uses an unsafe role (${report?.role ?? '?'}): ${problems.join('; ')}`,
    );
}
