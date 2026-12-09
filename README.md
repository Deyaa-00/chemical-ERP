# نظام إدارة الخلطات الكيميائية والسلامة

**Chemical Formula & Safety ERP**: منصة ويب لمعامل الكيماويات والمنظفات الصغيرة والمتوسطة.
مشروع تخرج، الفصل الأول.

## التقنيات

| الجزء | التقنية |
|---|---|
| الإطار (واجهة + خلفية) | Next.js 16 (App Router) + React 19 |
| التصميم | Tailwind CSS 4 |
| قاعدة البيانات | SQLite عبر Prisma 7 |
| بيانات الخطورة | PubChem API (مجاني) |
| مساعد السلامة | نموذج محلي عبر Ollama (qwen3:4b-instruct) |

## التشغيل لأول مرة

يحتاج **Node.js** (نسخة LTS).

```bash
npm install
```

ثم انسخ ملف الإعدادات:

```bash
copy .env.example .env
```

افتح `.env` وضع قيمة عشوائية طويلة (32 حرفاً على الأقل) في `SESSION_SECRET`.
لتفعيل مساعد السلامة الذكي (اختياري) نزّل برنامج **Ollama** من ollama.com ثم نزّل النموذج:

```bash
ollama pull qwen3:4b-instruct
```

يعمل النموذج على الجهاز نفسه دون إنترنت ودون مفتاح، ويجب أن يكون Ollama شغّالاً عند توليد الملخّص.

أنشئ قاعدة البيانات والبيانات التجريبية:

```bash
npm run db:migrate
```

```bash
npm run db:seed
```

شغّل المشروع:

```bash
npm run dev
```

ثم افتح http://localhost:3000

**الحسابات التجريبية** موجودة في `prisma/seed.mjs` (مدير وموظف مخزن).
لإعادة قاعدة البيانات لحالتها الأولى: `npm run db:reset`

## هيكل المشروع

```
app/                  الصفحات (View)
  login/              صفحة الدخول
  (app)/              كل الصفحات بعد الدخول، مع القائمة الجانبية
actions/              العمليات على الخادم (Controller) - Server Actions
lib/
  services/           منطق العمل: PubChem، التعارض، المخزون، الإنتاج، الذكاء الاصطناعي
  auth.js             المستخدم الحالي والتحقق من الصلاحيات
  permissions.js      مصفوفة الصلاحيات
  incompatibility-rules.js  جدول قواعد التعارض الكيميائي
prisma/
  schema.prisma       تعريف الجداول (Model)
  seed.mjs            البيانات التجريبية
components/           مكوّنات واجهة مشتركة
proxy.js              فحص أولي للجلسة قبل كل طلب
```

## المتطلبات الوظيفية المنفّذة

FR-01 إلى FR-21 كاملة: المستخدمون والصلاحيات، المواد مع جلب GHS من PubChem، مواقع التخزين،
الخلطات مع فحص النسب والتعارض الكيميائي، الدفعات والتنبيهات وقاعدة FEFO، أوامر الإنتاج مع الخصم
التلقائي، دورة الشراء، مساعد السلامة الذكي، واللوحة الرئيسية.

## الوثائق

- [المقترح (Project Proposal)](https://github.com/user-attachments/files/34924395/Project_Proposal_Semester1.docx)
- [وثيقة المتطلبات (SRS)](https://github.com/user-attachments/files/34924393/SRS_Semester1.docx)
- عرض السيمنار الأول: ملف `السيمنار الاول_ERP.pptx` في جذر المستودع
