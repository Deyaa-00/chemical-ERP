"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { authorize } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { ROLES } from "@/lib/permissions";
import { runAction, ValidationError, text } from "@/lib/action";

// FR-02: إدارة المستخدمين وأدوارهم (للمدير فقط)

const USERNAME_PATTERN = /^[a-zA-Z0-9._]{3,30}$/;

function readUserForm(formData, { passwordRequired }) {
  const data = {
    name: text(formData, "name"),
    username: text(formData, "username").toLowerCase(),
    role: text(formData, "role"),
    password: text(formData, "password"),
  };

  const errors = {};
  if (!data.name) errors.name = "الاسم مطلوب";
  if (!USERNAME_PATTERN.test(data.username)) {
    errors.username = "من 3 إلى 30 حرفاً إنجليزياً أو رقماً أو (. _)";
  }
  if (!Object.values(ROLES).includes(data.role)) errors.role = "اختر دوراً صحيحاً";
  if (passwordRequired || data.password) {
    if (data.password.length < 8) errors.password = "8 أحرف على الأقل";
  }

  if (Object.keys(errors).length) {
    throw new ValidationError("تحقق من الحقول المعلَّمة", errors);
  }
  return data;
}

async function ensureUsernameFree(username, exceptId) {
  const existing = await db.user.findUnique({ where: { username } });
  if (existing && existing.id !== exceptId) {
    throw new ValidationError("اسم المستخدم مستخدم مسبقاً", {
      username: "اسم المستخدم مستخدم مسبقاً",
    });
  }
}

export async function createUser(prevState, formData) {
  const result = await runAction(async () => {
    await authorize("users.manage");
    const data = readUserForm(formData, { passwordRequired: true });
    await ensureUsernameFree(data.username);

    await db.user.create({
      data: {
        name: data.name,
        username: data.username,
        role: data.role,
        passwordHash: await hashPassword(data.password),
      },
    });
    revalidatePath("/users");
    return { ok: true };
  });
  if (result.ok) redirect("/users");
  return result;
}

export async function updateUser(userId, prevState, formData) {
  const result = await runAction(async () => {
    const currentUser = await authorize("users.manage");
    const data = readUserForm(formData, { passwordRequired: false });
    await ensureUsernameFree(data.username, userId);

    // المدير لا يستطيع تغيير دوره بنفسه حتى لا يفقد صلاحية الإدارة
    if (userId === currentUser.id && data.role !== currentUser.role) {
      throw new ValidationError("لا يمكنك تغيير دورك بنفسك", {
        role: "لا يمكنك تغيير دورك بنفسك",
      });
    }

    const update = { name: data.name, username: data.username, role: data.role };
    if (data.password) update.passwordHash = await hashPassword(data.password);

    await db.user.update({ where: { id: userId }, data: update });
    revalidatePath("/users");
    return { ok: true };
  });
  if (result.ok) redirect("/users");
  return result;
}

// يُعطَّل المستخدم ولا يُحذف للحفاظ على سجل عملياته
export async function toggleUserActive(userId) {
  return runAction(async () => {
    const currentUser = await authorize("users.manage");
    if (userId === currentUser.id) {
      throw new ValidationError("لا يمكنك تعطيل حسابك");
    }
    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user) throw new ValidationError("المستخدم غير موجود");

    await db.user.update({ where: { id: userId }, data: { active: !user.active } });
    revalidatePath("/users");
    return { ok: true, message: user.active ? "تم تعطيل المستخدم" : "تم تفعيل المستخدم" };
  });
}
