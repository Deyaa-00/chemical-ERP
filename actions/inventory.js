"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { authorize } from "@/lib/auth";
import { runAction, ValidationError, text, number } from "@/lib/action";
import { nextCode } from "@/lib/services/codes";
import { startOfToday } from "@/lib/services/inventory";

// FR-12: تسجيل دفعة يدوياً (للمخزون الافتتاحي أو الاستلام خارج طلبات الشراء)

export async function createBatch(prevState, formData) {
  const result = await runAction(async () => {
    const user = await authorize("batches.create");

    const materialId = Number(text(formData, "materialId"));
    const quantity = number(formData, "quantity");
    const expiryRaw = text(formData, "expiryDate");
    const locationId = text(formData, "locationId") ? Number(text(formData, "locationId")) : null;
    const expiryDate = expiryRaw ? new Date(expiryRaw) : null;

    const errors = {};
    if (!materialId) errors.materialId = "اختر المادة";
    if (!quantity || Number.isNaN(quantity) || quantity <= 0) errors.quantity = "أدخل كمية أكبر من صفر";
    if (!expiryDate || Number.isNaN(expiryDate.getTime())) {
      errors.expiryDate = "أدخل تاريخ صلاحية صحيحاً";
    } else if (expiryDate < startOfToday()) {
      errors.expiryDate = "لا يمكن تسجيل دفعة منتهية الصلاحية";
    }
    if (Object.keys(errors).length) throw new ValidationError("تحقق من الحقول المعلَّمة", errors);

    const batch = await db.$transaction(async (tx) => {
      const code = await nextCode("batch", "B", tx);
      return tx.batch.create({
        data: {
          code,
          materialId,
          initialQuantity: quantity,
          quantity,
          expiryDate,
          locationId,
          createdById: user.id,
        },
      });
    });

    revalidatePath("/inventory");
    revalidatePath(`/materials/${materialId}`);
    return { ok: true, code: batch.code };
  });
  if (result.ok) redirect(`/inventory?created=${result.code}`);
  return result;
}

// تعديل دفعة: للجرد الدوري أو تصحيح خطأ إدخال.
// يُسمح بتعديل الكمية المتبقية وتاريخ الصلاحية والموقع فقط؛ المادة والكمية الأصلية
// ورمز الدفعة ثابتة حتى يبقى تتبّع الدفعة (Traceability) صحيحاً.
export async function updateBatch(batchId, prevState, formData) {
  const result = await runAction(async () => {
    await authorize("batches.edit");
    const batch = await db.batch.findUnique({ where: { id: batchId } });
    if (!batch) throw new ValidationError("الدفعة غير موجودة");

    const quantity = number(formData, "quantity");
    const expiryRaw = text(formData, "expiryDate");
    const locationId = text(formData, "locationId") ? Number(text(formData, "locationId")) : null;
    const expiryDate = expiryRaw ? new Date(expiryRaw) : null;

    const errors = {};
    if (quantity === null || Number.isNaN(quantity) || quantity < 0) {
      errors.quantity = "أدخل كمية صفر أو أكثر";
    } else if (quantity > batch.initialQuantity) {
      errors.quantity = `لا يمكن أن تزيد الكمية المتبقية عن الكمية الأصلية (${batch.initialQuantity})`;
    }
    if (!expiryDate || Number.isNaN(expiryDate.getTime())) errors.expiryDate = "أدخل تاريخ صلاحية صحيحاً";
    if (Object.keys(errors).length) throw new ValidationError("تحقق من الحقول المعلَّمة", errors);

    await db.batch.update({ where: { id: batchId }, data: { quantity, expiryDate, locationId } });
    revalidatePath("/inventory");
    revalidatePath(`/materials/${batch.materialId}`);
    return { ok: true, code: batch.code };
  });
  if (result.ok) redirect(`/inventory?updated=${result.code}`);
  return result;
}

// حذف دفعة سُجّلت بالخطأ. يُمنع الحذف إن كانت الدفعة قد صُرف منها في الإنتاج
// أو جاءت من طلب شراء، لأن حذفها يكسر سجل الاستهلاك أو سجل الاستلام.
export async function deleteBatch(batchId) {
  const result = await runAction(async () => {
    await authorize("batches.delete");
    const batch = await db.batch.findUnique({
      where: { id: batchId },
      include: { _count: { select: { consumptions: true } } },
    });
    if (!batch) throw new ValidationError("الدفعة غير موجودة");
    if (batch._count.consumptions > 0) {
      throw new ValidationError("لا يمكن الحذف: صُرف من هذه الدفعة في أوامر إنتاج. عدّل كميتها بدلاً من ذلك");
    }
    if (batch.purchaseOrderId) {
      throw new ValidationError("لا يمكن الحذف: الدفعة مرتبطة بطلب شراء مستلَم. عدّل كميتها بدلاً من ذلك");
    }
    await db.batch.delete({ where: { id: batchId } });
    revalidatePath("/inventory");
    revalidatePath(`/materials/${batch.materialId}`);
    return { ok: true, code: batch.code };
  });
  if (result.ok) redirect(`/inventory?deleted=${result.code}`);
  return result;
}
