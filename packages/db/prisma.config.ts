import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Prisma ORM 7 reads the connection string here instead of schema.prisma.
// The CLI no longer loads .env on its own, so dotenv does it for local runs;
// Docker and CI pass DATABASE_URL directly.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // process.env keeps `prisma generate` working in CI where no database is set.
    url: process.env.DATABASE_URL,
  },
});
