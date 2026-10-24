import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import LoginForm from "./login-form";

export const metadata = { title: "تسجيل الدخول" };

export default async function LoginPage() {
  // إذا كان المستخدم داخلاً مسبقاً ننقله للرئيسية
  if (await getCurrentUser()) redirect("/");

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-teal-700 text-2xl text-white">
            ⚗
          </div>
          <h1 className="text-lg font-bold">نظام إدارة الخلطات الكيميائية</h1>
          <p className="text-sm text-gray-500">والسلامة</p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
