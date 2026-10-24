import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { readSession } from "@/lib/session";
import { can } from "@/lib/permissions";

// طبقة الوصول للمستخدم الحالي (FR-03).
// كل صفحة وكل عملية تمر من هنا، فالتحقق من الصلاحية يتم في الخادم
// وليس بإخفاء الأزرار في الواجهة فقط (NFR-02).

// cache: يقرأ المستخدم مرة واحدة فقط لكل طلب مهما استُدعي
export const getCurrentUser = cache(async () => {
  const session = await readSession();
  if (!session?.userId) return null;

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, username: true, role: true, active: true },
  });
  if (!user || !user.active) return null;
  return user;
});

// للصفحات: يعيد التوجيه لصفحة الدخول إذا لم يكن هناك مستخدم
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

// للصفحات: يعيد التوجيه للرئيسية إذا لم يملك المستخدم الصلاحية
export async function requirePermission(permission) {
  const user = await requireUser();
  if (!can(user.role, permission)) redirect("/?denied=1");
  return user;
}

// للعمليات (Server Actions): يرمي خطأ بدلاً من إعادة التوجيه
export class PermissionError extends Error {
  constructor() {
    super("لا تملك صلاحية لهذه العملية");
  }
}

export async function authorize(permission) {
  const user = await getCurrentUser();
  if (!user || !can(user.role, permission)) throw new PermissionError();
  return user;
}
