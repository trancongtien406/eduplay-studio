import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';

type PoolOptions = {
  connectionString: string;
  max?: number;
  connectionTimeoutMillis: number;
};

/**
 * Prisma ORM 7 talks to Postgres through the `pg` driver adapter.
 * `connection_limit` and `pool_timeout` were Prisma engine URL parameters; `pg`
 * does not understand them, so they are translated to pool options here and
 * removed from the URL. The 5 second connect timeout keeps the Prisma 6 default.
 */
export function poolOptions(url = process.env.DATABASE_URL ?? ''): PoolOptions {
  if (!url) throw new Error('DATABASE_URL is not set');
  const parsed = new URL(url);
  const limit = Number(parsed.searchParams.get('connection_limit') ?? '');
  const poolTimeout = Number(parsed.searchParams.get('pool_timeout') ?? '');
  parsed.searchParams.delete('connection_limit');
  parsed.searchParams.delete('pool_timeout');
  return {
    connectionString: parsed.toString(),
    ...(Number.isFinite(limit) && limit > 0 ? { max: limit } : {}),
    connectionTimeoutMillis:
      Number.isFinite(poolTimeout) && poolTimeout > 0 ? poolTimeout * 1000 : 5000,
  };
}

export function createAdapter(url?: string): PrismaPg {
  return new PrismaPg(poolOptions(url));
}

export function createPrisma(url?: string): PrismaClient {
  return new PrismaClient({ adapter: createAdapter(url) });
}
