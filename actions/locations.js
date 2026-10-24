"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { authorize } from "@/lib/auth";
import { runAction, ValidationError, text } from "@/lib/action";
import { LOCATION_TYPES } from "@/lib/constants";

// FR-07: إدارة مواقع التخزين (للمدير)

function readLocationForm(formData) {
  const data = {
    name: text(formData, "name"),
    type: text(formData, "type"),
    description: text(formData, "description") || null,
  };
  const errors = {};
  if (!data.name) errors.name = "اسم الموقع مطلوب";
  if (!LOCATION_TYPES[data.type]) errors.type = "اختر نوع الموقع";
  if (Object.keys(errors).length) throw new ValidationError("تحقق من الحقول المعلَّمة", errors);
  return data;
}

async function ensureNameFree(name, exceptId) {
  const existing = await db.storageLocation.findUnique({ where: { name } });
  if (existing && existing.id !== exceptId) {
    throw new ValidationError("يوجد موقع بهذا الاسم", { name: "يوجد موقع بهذا الاسم" });
  }
}

export async function createLocation(prevState, formData) {
  const result = await runAction(async () => {
    await authorize("locations.manage");
    const data = readLocationForm(formData);
    await ensureNameFree(data.name);
    await db.storageLocation.create({ data });
    revalidatePath("/locations");
    return { ok: true };
  });
  if (result.ok) redirect("/locations");
  return result;
}

export async function updateLocation(locationId, prevState, formData) {
  const result = await runAction(async () => {
    await authorize("locations.manage");
    const data = readLocationForm(formData);
    await ensureNameFree(data.name, locationId);
    await db.storageLocation.update({ where: { id: locationId }, data });
    revalidatePath("/locations");
    return { ok: true };
  });
  if (result.ok) redirect("/locations");
  return result;
}

export async function deleteLocation(locationId) {
  return runAction(async () => {
    await authorize("locations.manage");
    const batchCount = await db.batch.count({ where: { locationId, quantity: { gt: 0 } } });
    if (batchCount > 0) {
      throw new ValidationError(`لا يمكن الحذف: يوجد في الموقع ${batchCount} دفعة`);
    }
    // الدفعات المستهلكة بالكامل تبقى في السجل لكن بلا موقع
    await db.batch.updateMany({ where: { locationId }, data: { locationId: null } });
    await db.storageLocation.delete({ where: { id: locationId } });
    revalidatePath("/locations");
    return { ok: true, message: "تم حذف الموقع" };
  });
}
