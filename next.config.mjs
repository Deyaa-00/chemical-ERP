/** @type {import('next').NextConfig} */
const nextConfig = {
  // كل صفحات النظام تعرض بيانات حيّة من قاعدة البيانات، لذلك لا نستخدم
  // Cache Components ونعتمد نموذج التخزين المؤقت السابق الأبسط
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // better-sqlite3 مكتبة أصلية (native) يجب ألا تُجمَّع داخل الحزمة
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
