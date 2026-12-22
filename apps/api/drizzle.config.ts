import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/shared/database/schema.ts',
  out: './drizzle',
  schemaFilter: ['identity', 'restaurants', 'reservations', 'notifications', 'reviews', 'experiences'],
});
