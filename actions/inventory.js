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
