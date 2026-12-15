import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  casing: "snake_case",
  schemaFilter: ["ursa"],
  // Migrations tracking table also lives in schema ursa so the app DB role needs privileges only on ursa.
  migrations: { schema: "ursa", table: "__drizzle_migrations" },
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
