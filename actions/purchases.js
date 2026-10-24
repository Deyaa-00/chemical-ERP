"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { authorize } from "@/lib/auth";
import { runAction, ValidationError, text } from "@/lib/action";
import { nextCode } from "@/lib/services/codes";
import { startOfToday } from "@/lib/services/inventory";

// دورة الشراء: جديد ← موافَق عليه ← مستلَم (أو مرفوض)

// FR-17: إنشاء طلب شراء
export async function createPurchaseOrder(prevState, formData) {
  const result = await runAction(async () => {
    const user = await authorize("purchases.create");

    let items = [];
    try {
      items = JSON.parse(text(formData, "items") || "[]");
    } catch {
      items = [];
    }
    items = items
      .filter((item) => item.materialId)
      .map((item) => ({ materialId: Number(item.materialId), quantity: Number(item.quantity) }));

    if (items.length === 0) {
      throw new ValidationError("أضف مادة واحدة على الأقل", { items: "أضف مادة واحدة على الأقل" });
    }
    if (items.some((item) => !Number.isFinite(item.quantity) || item.quantity <= 0)) {
      throw new ValidationError("كل كمية يجب أن تكون أكبر من صفر", { items: "كل كمية يجب أن تكون أكبر من صفر" });
    }
    if (new Set(items.map((item) => item.materialId)).size !== items.length) {
      throw new ValidationError("لا يمكن تكرار المادة نفسها في الطلب", { items: "لا يمكن تكرار المادة نفسها" });
    }

    const order = await db.$transaction(async (tx) => {
      const code = await nextCode("purchaseOrder", "PR", tx);
      return tx.purchaseOrder.create({
        data: {
          code,
          supplier: text(formData, "supplier") || null,
          notes: text(formData, "notes") || null,
          createdById: user.id,
          items: { create: items },
        },
      });
    });
    revalidatePath("/purchases");
    return { ok: true, id: order.id };
  });
  if (result.ok) redirect(`/purchases/${result.id}`);
  return result;
}

// FR-18: الموافقة أو الرفض (للمدير)
export async function decidePurchaseOrder(orderId, approve, reason) {
  return runAction(async () => {
    const user = await authorize("purchases.approve");
    const order = await db.purchaseOrder.findUnique({ where: { id: orderId } });
    if (!order) throw new ValidationError("الطلب غير موجود");
    if (order.status !== "NEW") throw new ValidationError("لا يُتخذ القرار إلا على طلب بحالة «جديد»");

    const rejectReason = (reason ?? "").trim();
    if (!approve && !rejectReason) throw new ValidationError("سبب الرفض إلزامي");

    await db.purchaseOrder.update({
      where: { id: orderId },
      data: {
        status: approve ? "APPROVED" : "REJECTED",
        rejectReason: approve ? null : rejectReason,
        decidedById: user.id,
        decidedAt: new Date(),
      },
    });
    revalidatePath("/purchases");
    revalidatePath(`/purchases/${orderId}`);
    return { ok: true, message: approve ? "تمت الموافقة على الطلب" : "تم رفض الطلب" };
  });
}

// FR-19: استلام الطلب وتسجيل الكميات كدفعات في المخزون
export async function receivePurchaseOrder(orderId, prevState, formData) {
  return runAction(async () => {
    const user = await authorize("purchases.receive");
    const order = await db.purchaseOrder.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) throw new ValidationError("الطلب غير موجود");
    if (order.status !== "APPROVED") throw new ValidationError("لا يُستلم إلا طلب بحالة «موافَق عليه»");

    const errors = {};
    const lines = order.items.map((item) => {
      const quantity = Number(text(formData, `quantity_${item.id}`));
      const expiryRaw = text(formData, `expiry_${item.id}`);
      const expiryDate = expiryRaw ? new Date(expiryRaw) : null;
      const locationRaw = text(formData, `location_${item.id}`);

      if (!Number.isFinite(quantity) || quantity <= 0) errors[`quantity_${item.id}`] = "كمية غير صحيحة";
      if (!expiryDate || Number.isNaN(expiryDate.getTime())) {
        errors[`expiry_${item.id}`] = "تاريخ الصلاحية مطلوب";
      } else if (expiryDate < startOfToday()) {
        errors[`expiry_${item.id}`] = "التاريخ منتهٍ";
      }
      return { item, quantity, expiryDate, locationId: locationRaw ? Number(locationRaw) : null };
    });
    if (Object.keys(errors).length) throw new ValidationError("تحقق من بيانات الاستلام", errors);

    await db.$transaction(async (tx) => {
      for (const line of lines) {
        const code = await nextCode("batch", "B", tx);
        await tx.batch.create({
          data: {
            code,
            materialId: line.item.materialId,
            initialQuantity: line.quantity,
            quantity: line.quantity,
            expiryDate: line.expiryDate,
            locationId: line.locationId,
            purchaseOrderId: order.id,
            createdById: user.id,
          },
        });
      }
      await tx.purchaseOrder.update({
        where: { id: order.id },
        data: { status: "RECEIVED", receivedById: user.id, receivedAt: new Date() },
      });
    });

    revalidatePath("/purchases");
    revalidatePath(`/purchases/${orderId}`);
    revalidatePath("/inventory");
    return { ok: true, message: "تم الاستلام وإضافة الكميات إلى المخزون" };
  });
}
