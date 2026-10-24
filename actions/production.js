"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { authorize } from "@/lib/auth";
import { runAction, ValidationError, text, number } from "@/lib/action";
import { nextCode } from "@/lib/services/codes";
import { planProduction, hasShortage } from "@/lib/services/production";
import { UNITS } from "@/lib/constants";
import { formatNumber } from "@/components/ui";

function shortageMessage(plan) {
  const lines = plan
    .filter((line) => line.shortage > 0)
    .map((line) => `${line.materialName}: نقص ${formatNumber(line.shortage)} ${UNITS[line.unit]}`);
  return `المواد غير كافية: ${lines.join("، ")}`;
}

async function loadFormulaItems(formulaId, tx = db) {
  return tx.formulaItem.findMany({
    where: { formulaId },
    include: { material: { select: { name: true, unit: true } } },
  });
}

// FR-15: إنشاء أمر إنتاج والتحقق من توفّر المواد
export async function createProductionOrder(prevState, formData) {
  const result = await runAction(async () => {
    const user = await authorize("production.create");
    const formulaId = Number(text(formData, "formulaId"));
    const quantity = number(formData, "quantity");
    const plannedRaw = text(formData, "plannedDate");

    const errors = {};
    if (!formulaId) errors.formulaId = "اختر الخلطة";
    if (!quantity || Number.isNaN(quantity) || quantity <= 0) errors.quantity = "أدخل كمية أكبر من صفر";
    if (Object.keys(errors).length) throw new ValidationError("تحقق من الحقول المعلَّمة", errors);

    const formula = await db.formula.findUnique({ where: { id: formulaId } });
    if (!formula || formula.status !== "APPROVED") {
      throw new ValidationError("لا يُنشأ أمر إنتاج إلا لخلطة معتمدة", { formulaId: "اختر خلطة معتمدة" });
    }

    const plan = await planProduction(await loadFormulaItems(formulaId), quantity);
    if (hasShortage(plan)) throw new ValidationError(shortageMessage(plan));

    const order = await db.$transaction(async (tx) => {
      const code = await nextCode("productionOrder", "PO", tx);
      return tx.productionOrder.create({
        data: {
          code,
          formulaId,
          quantity,
          plannedDate: plannedRaw ? new Date(plannedRaw) : null,
          createdById: user.id,
        },
      });
    });
    revalidatePath("/production");
    return { ok: true, id: order.id };
  });
  if (result.ok) redirect(`/production/${result.id}`);
  return result;
}

// FR-16: تنفيذ أمر الإنتاج وخصم الكميات من الدفعات حسب FEFO
// كل الخطوات داخل transaction واحدة: إما أن تُخصم كل الكميات أو لا شيء
export async function executeProductionOrder(orderId) {
  return runAction(async () => {
    const user = await authorize("production.execute");

    await db.$transaction(async (tx) => {
      const order = await tx.productionOrder.findUnique({ where: { id: orderId } });
      if (!order) throw new ValidationError("أمر الإنتاج غير موجود");
      if (order.status !== "NEW") throw new ValidationError("لا يمكن تنفيذ هذا الأمر في حالته الحالية");

      // نعيد الحساب داخل الـ transaction لأن المخزون قد يتغيّر منذ إنشاء الأمر
      const plan = await planProduction(await loadFormulaItems(order.formulaId, tx), order.quantity, tx);
      if (hasShortage(plan)) throw new ValidationError(shortageMessage(plan));

      for (const line of plan) {
        for (const allocation of line.allocations) {
          await tx.batch.update({
            where: { id: allocation.batchId },
            data: { quantity: { decrement: allocation.quantity } },
          });
          await tx.productionConsumption.create({
            data: {
              productionOrderId: order.id,
              batchId: allocation.batchId,
              materialId: line.materialId,
              quantity: allocation.quantity,
            },
          });
        }
      }

      await tx.productionOrder.update({
        where: { id: order.id },
        data: { status: "DONE", executedById: user.id, executedAt: new Date() },
      });
    });

    revalidatePath("/production");
    revalidatePath(`/production/${orderId}`);
    revalidatePath("/inventory");
    return { ok: true, message: "تم تنفيذ أمر الإنتاج وخصم الكميات من المخزون" };
  });
}

export async function cancelProductionOrder(orderId) {
  return runAction(async () => {
    await authorize("production.create");
    const order = await db.productionOrder.findUnique({ where: { id: orderId } });
    if (!order || order.status !== "NEW") throw new ValidationError("لا يمكن إلغاء هذا الأمر");
    await db.productionOrder.update({ where: { id: orderId }, data: { status: "CANCELLED" } });
    revalidatePath("/production");
    revalidatePath(`/production/${orderId}`);
    return { ok: true, message: "تم إلغاء أمر الإنتاج" };
  });
}
