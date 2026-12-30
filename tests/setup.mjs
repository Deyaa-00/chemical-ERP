// تجهيز بيئة الاختبار: قاعدة بيانات مؤقتة فارغة + بدائل بسيطة لأجزاء Next.js
// (الكوكي، إعادة التوجيه، تحديث الصفحات) لأنها لا تعمل خارج الخادم.
// قاعدة بيانات المشروع dev.db لا تُلمس إطلاقاً.
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import "./alias-hooks.mjs";

const file = path.join(mkdtempSync(path.join(tmpdir(), "erp-test-")), "test.db").replaceAll("\\", "/");
process.env.DATABASE_URL = `file:${file}`;
process.env.SESSION_SECRET = "test-only-secret-test-only-secret-0000";

const raw = new Database(file);
for (const dir of readdirSync("prisma/migrations").sort()) {
  if (!dir.includes(".")) raw.exec(readFileSync(`prisma/migrations/${dir}/migration.sql`, "utf8"));
}
raw.close();

const STUBS = {
  "next/cache": "export const revalidatePath = () => {};",
  "next/headers": `
    const jar = (globalThis.__jar ??= new Map());
    export const cookies = async () => ({
      get: (n) => (jar.has(n) ? { value: jar.get(n) } : undefined),
      set: (n, v) => jar.set(n, v),
      delete: (n) => jar.delete(n),
    });`,
  "next/navigation": `
    export class Redirect extends Error { constructor(url) { super("redirect " + url); this.url = url; } }
    export const redirect = (url) => { throw new Redirect(url); };
    export const notFound = () => { throw new Error("notFound"); };
    export const unstable_rethrow = (e) => { if (e instanceof Redirect) throw e; };`,
  "@/components/ui": "export const formatNumber = (n) => String(Math.round(n * 1000) / 1000);",
};
registerHooks({
  resolve: (s, c, next) => (STUBS[s] ? { url: `stub:${s}`, shortCircuit: true } : next(s, c)),
  load: (url, c, next) =>
    url.startsWith("stub:") ? { format: "module", source: STUBS[url.slice(5)], shortCircuit: true } : next(url, c),
});

export const { db } = await import("@/lib/db");
const { hashPassword } = await import("@/lib/password");
const { createSession } = await import("@/lib/session");

export const PASSWORD = "Test-pass-1";
export const jar = () => (globalThis.__jar ??= new Map());

export async function makeUser(username, role, active = true) {
  return db.user.create({ data: { name: username, username, role, active, passwordHash: await hashPassword(PASSWORD) } });
}
export const signInAs = (user) => createSession(user.id);
export function form(values) {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
}
// العمليات الناجحة تنتهي بإعادة توجيه؛ نعيد الرابط بدلاً من رمي الخطأ
export async function redirectOf(promise) {
  try {
    return { result: await promise };
  } catch (e) {
    if (e.url) return { url: e.url };
    throw e;
  }
}
export const inDays = (n) => {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() + n));
};
