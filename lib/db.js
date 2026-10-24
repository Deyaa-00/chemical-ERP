import { PrismaClient } from "@/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

// اتصال واحد بقاعدة البيانات لكل التطبيق.
// في وضع التطوير يعيد Next.js تحميل الملفات كثيراً، لذلك نحفظ الاتصال
// في globalThis حتى لا يُنشأ اتصال جديد مع كل تعديل.

function createClient() {
  const adapter = new PrismaBetterSqlite3({ url: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis;

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
