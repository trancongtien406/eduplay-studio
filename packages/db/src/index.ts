import { PrismaClient } from '@prisma/client';

export { PrismaClient };
export * from '@prisma/client';
export { saveSessionReport } from './report';

export function createPrisma(): PrismaClient {
  return new PrismaClient();
}
