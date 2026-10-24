import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// إعدادات Prisma: مكان ملف الجداول، ومجلد التعديلات (migrations)،
// وأمر البيانات الأولية، ورابط قاعدة البيانات من ملف .env
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node prisma/seed.mjs",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
