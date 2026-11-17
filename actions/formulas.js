"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { authorize } from "@/lib/auth";
import { runAction, ValidationError, text } from "@/lib/action";
import { checkIncompatibility } from "@/lib/services/incompatibility";
import { missingChecklistItems } from "@/lib/services/approval-checklist";

// FR-08: إدارة الخلطات، FR-09: مجموع النسب، FR-10: فحص التعارض

const TOLERANCE = 0.01;

function readFormulaForm(formData) {
  const data = {
    code: text(formData, "code").toUpperCase(),
    name: text(formData, "name"),
    description: text(formData, "description") || null,
  };

  // المكوّنات تصل كـ JSON من النموذج: [{ materialId, percentage }]
  let items = [];
  try {
    items = JSON.parse(text(formData, "items") || "[]");
  } catch {
    items = [];
  }
  items = items
    .filter((item) => item.materialId)
    .map((item) => ({ materialId: Number(item.materialId), percentage: Number(item.percentage) }));

  const errors = {};
  if (!data.code) errors.code = "رمز الخلطة مطلوب";
  if (!data.name) errors.name = "اسم الخلطة مطلوب";

  if (items.length === 0) {
    errors.items = "أضف مكوّناً واحداً على الأقل";
  } else if (items.some((item) => !Number.isFinite(item.percentage) || item.percentage <= 0)) {
    errors.items = "كل نسبة يجب أن تكون أكبر من صفر";
  } else if (new Set(items.map((item) => item.materialId)).size !== items.length) {
    errors.items = "لا يمكن تكرار المادة نفسها في الخلطة";
  } else {
    // FR-09: التحقق من أن المجموع 100%
    const total = items.reduce((sum, item) => sum + item.percentage, 0);
    if (Math.abs(total - 100) > TOLERANCE) {
      errors.items = `مجموع النسب يجب أن يساوي 100%، المجموع الحالي: ${Number(total.toFixed(3))}%`;
    }
  }

  if (Object.keys(errors).length) {
    throw new ValidationError(errors.items ?? "تحقق من الحقول المعلَّمة", errors);
  }
  return { data, items };
}

async function ensureCodeFree(code, exceptId) {
  const existing = await db.formula.findUnique({ where: { code } });
  if (existing && existing.id !== exceptId) {
    throw new ValidationError("رمز الخلطة مستخدم مسبقاً", { code: "رمز الخلطة مستخدم مسبقاً" });
  }
}

export async function createFormula(prevState, formData) {
  const result = await runAction(async () => {
    const user = await authorize("formulas.manage");
    const { data, items } = readFormulaForm(formData);
    await ensureCodeFree(data.code);

    const formula = await db.formula.create({
      data: { ...data, createdById: user.id, items: { create: items } },
    });
    revalidatePath("/formulas");
    return { ok: true, id: formula.id };
  });
  if (result.ok) redirect(`/formulas/${result.id}`);
  return result;
}

export async function updateFormula(formulaId, prevState, formData) {
  const result = await runAction(async () => {
    await authorize("formulas.manage");
    const formula = await db.formula.findUnique({ where: { id: formulaId } });
    if (!formula) throw new ValidationError("الخلطة غير موجودة");
    if (formula.status === "ARCHIVED") throw new ValidationError("لا يمكن تعديل خلطة مؤرشفة");

    const { data, items } = readFormulaForm(formData);
    await ensureCodeFree(data.code, formulaId);

    // تعديل المكوّنات يعيد الخلطة لحالة المسودة لتُراجَع وتُعتمد من جديد
    await db.$transaction([
      db.formulaItem.deleteMany({ where: { formulaId } }),
      db.formula.update({
        where: { id: formulaId },
        data: {
          ...data,
          status: "DRAFT",
          approvedById: null,
          approvedAt: null,
          conflictAcknowledged: false,
          conflictAckById: null,
          conflictAckAt: null,
          items: { create: items },
        },
      }),
    ]);
    revalidatePath("/formulas");
    return { ok: true };
  });
  if (result.ok) redirect(`/formulas/${formulaId}`);
  return result;
}

// اعتماد الخلطة. إذا فيها تعارض يلزم تأكيد صريح من المدير ويُسجَّل اسمه (FR-10)
// ويلزم أيضاً تأكيد كل بنود قائمة تحقق المخاطر المبنية من بيانات GHS للمكوّنات
export async function approveFormula(formulaId, acknowledgeConflicts, checkedItems = []) {
  return runAction(async () => {
    const user = await authorize("formulas.manage");
    const formula = await db.formula.findUnique({
      where: { id: formulaId },
      include: { items: { include: { material: true } } },
    });
    if (!formula) throw new ValidationError("الخلطة غير موجودة");
    if (formula.status !== "DRAFT") throw new ValidationError("الخلطة ليست مسودة");

    const materials = formula.items.map((item) => item.material);
    // التحقق على الخادم: لا يكفي تعطيل الزر في الواجهة
    const missing = missingChecklistItems(materials, checkedItems);
    if (missing.length > 0) {
      throw new ValidationError(`أكّد كل بنود قائمة تحقق المخاطر قبل الاعتماد (${missing.length} غير مؤكَّد)`);
    }

    const conflicts = checkIncompatibility(materials);
    if (conflicts.length > 0 && !acknowledgeConflicts) {
      throw new ValidationError("الخلطة تحتوي على تعارض كيميائي ويلزم تأكيدك قبل الاعتماد");
    }

    await db.formula.update({
      where: { id: formulaId },
      data: {
        status: "APPROVED",
        approvedById: user.id,
        approvedAt: new Date(),
        ...(conflicts.length > 0 && {
          conflictAcknowledged: true,
          conflictAckById: user.id,
          conflictAckAt: new Date(),
        }),
      },
    });
    revalidatePath(`/formulas/${formulaId}`);
    revalidatePath("/formulas");
    return { ok: true, message: "تم اعتماد الخلطة" };
  });
}

// الحذف للخلطة غير المستخدمة، والأرشفة للخلطة المستخدمة في أوامر إنتاج
export async function deleteFormula(formulaId) {
  const result = await runAction(async () => {
    await authorize("formulas.manage");
    const usedCount = await db.productionOrder.count({ where: { formulaId } });
    if (usedCount > 0) {
      await db.formula.update({ where: { id: formulaId }, data: { status: "ARCHIVED" } });
      revalidatePath("/formulas");
      return { ok: true, archived: true };
    }
    await db.formula.delete({ where: { id: formulaId } });
    revalidatePath("/formulas");
    return { ok: true };
  });
  if (result.ok && !result.archived) redirect("/formulas");
  if (result.archived) return { ok: true, message: "الخلطة مستخدمة في أوامر إنتاج، فتمت أرشفتها بدل حذفها" };
  return result;
}
