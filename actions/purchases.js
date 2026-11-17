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

// المستلَم حتى الآن لكل مادة في الطلب = مجموع الدفعات المسجّلة من هذا الطلب
async function receivedByMaterial(orderId, client) {
  const batches = await client.batch.findMany({
    where: { purchaseOrderId: orderId },
    select: { materialId: true, initialQuantity: true },
  });
  const totals = new Map();
  for (const b of batches) totals.set(b.materialId, (totals.get(b.materialId) ?? 0) + b.initialQuantity);
  return totals;
}

// FR-19: استلام الطلب وتسجيل الكميات كدفعات في المخزون
// يدعم الاستلام الجزئي: قد يصل جزء من الكمية الآن والباقي لاحقاً على عدة شحنات.
// كل شحنة تُسجَّل كدفعة مستقلة (لأن لها تاريخ صلاحية خاصاً بها)، ويبقى الطلب
// «مستلَماً جزئياً» حتى تكتمل كل الكميات أو يغلقه المستخدم يدوياً.
export async function receivePurchaseOrder(orderId, prevState, formData) {
  return runAction(async () => {
    const user = await authorize("purchases.receive");
    const order = await db.purchaseOrder.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) throw new ValidationError("الطلب غير موجود");
    if (order.status !== "APPROVED" && order.status !== "PARTIAL") {
      throw new ValidationError("لا يُستلم إلا طلب «موافَق عليه» أو «مستلَم جزئياً»");
    }
    const closeOrder = text(formData, "closeOrder") === "on";
    const received = await receivedByMaterial(orderId, db);

    const errors = {};
    const lines = [];
    for (const item of order.items) {
      const remaining = Math.max(item.quantity - (received.get(item.materialId) ?? 0), 0);
      if (remaining === 0) continue; // هذه المادة اكتمل استلامها سابقاً

      const raw = text(formData, `quantity_${item.id}`);
      const quantity = raw === "" ? 0 : Number(raw);
      if (!Number.isFinite(quantity) || quantity < 0) {
        errors[`quantity_${item.id}`] = "كمية غير صحيحة";
        continue;
      }
      if (quantity > remaining) {
        errors[`quantity_${item.id}`] = `أكبر من المتبقي (${remaining})`;
        continue;
      }
      if (quantity === 0) continue; // لم يصل شيء من هذه المادة في هذه الشحنة

      const expiryRaw = text(formData, `expiry_${item.id}`);
      const expiryDate = expiryRaw ? new Date(expiryRaw) : null;
      const locationRaw = text(formData, `location_${item.id}`);
      if (!expiryDate || Number.isNaN(expiryDate.getTime())) {
        errors[`expiry_${item.id}`] = "تاريخ الصلاحية مطلوب";
      } else if (expiryDate < startOfToday()) {
        errors[`expiry_${item.id}`] = "التاريخ منتهٍ";
      }
      lines.push({ item, quantity, expiryDate, locationId: locationRaw ? Number(locationRaw) : null });
    }
    if (Object.keys(errors).length) throw new ValidationError("تحقق من بيانات الاستلام", errors);
    if (lines.length === 0 && !closeOrder) {
      throw new ValidationError("أدخل كمية مستلمة لمادة واحدة على الأقل");
    }

    let fullyReceived = false;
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
      const totals = await receivedByMaterial(order.id, tx);
      fullyReceived = order.items.every((item) => (totals.get(item.materialId) ?? 0) >= item.quantity);
      await tx.purchaseOrder.update({
        where: { id: order.id },
        data: {
          status: fullyReceived || closeOrder ? "RECEIVED" : "PARTIAL",
          receivedById: user.id,
          receivedAt: new Date(),
        },
      });
    });

    revalidatePath("/purchases");
    revalidatePath(`/purchases/${orderId}`);
    revalidatePath("/inventory");
    let message = "تم الاستلام الكامل وإضافة الكميات إلى المخزون";
    if (!fullyReceived) {
      message = closeOrder
        ? "تم إغلاق الطلب دون انتظار بقية الكميات"
        : "تم تسجيل الشحنة؛ الطلب «مستلَم جزئياً» بانتظار بقية الكميات";
    }
    return { ok: true, message };
  });
}
