"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { createSession, deleteSession } from "@/lib/session";
import { text } from "@/lib/action";

// FR-01: تسجيل الدخول
export async function login(prevState, formData) {
  const username = text(formData, "username");
  const password = text(formData, "password");

  if (!username || !password) {
    return { error: "أدخل اسم المستخدم وكلمة المرور" };
  }

  const user = await db.user.findUnique({ where: { username } });
  const valid = user && (await verifyPassword(password, user.passwordHash));

  // نفس الرسالة في كل الحالات حتى لا نكشف إن كان اسم المستخدم موجوداً
  if (!valid || !user.active) {
    return { error: "بيانات الدخول غير صحيحة", username };
  }

  await createSession(user.id);
  redirect("/");
}

// FR-01: تسجيل الخروج
export async function logout() {
  await deleteSession();
  redirect("/login");
}
