import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  // Point to your schema file (relative to this file)
  schema: "./prisma/schema.prisma",

  migrations: {
    path: "./prisma/migrations",
  },

  datasource: {
    // This is where the CLI (migrate, db push) gets its connection URL.
    // Read with a fallback rather than prisma's env(), which throws when the
    // variable is missing — `prisma generate` doesn't need a database, so it
    // should work in CI and fresh clones without a .env file.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
