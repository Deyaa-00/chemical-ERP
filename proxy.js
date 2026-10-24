import { NextResponse } from "next/server";

// فحص سريع قبل كل طلب: إذا لم توجد كوكي الجلسة أصلاً ننقل المستخدم
// لصفحة الدخول. هذا فحص أولي فقط، والتحقق الحقيقي من الجلسة والصلاحية
// يتم في lib/auth.js داخل كل صفحة وعملية.

export function proxy(request) {
  const hasSession = request.cookies.has("session");
  if (!hasSession) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // كل المسارات ما عدا صفحة الدخول وملفات Next.js الثابتة
  matcher: ["/((?!login|_next/static|_next/image|favicon.ico).*)"],
};
