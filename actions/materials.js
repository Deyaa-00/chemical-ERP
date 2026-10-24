"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { authorize } from "@/lib/auth";
import { runAction, ValidationError, text, number } from "@/lib/action";
import { UNITS, HAZARD_LEVELS } from "@/lib/constants";
import { REACTIVE_GROUPS } from "@/lib/incompatibility-rules";
import { isValidCas, readGhs } from "@/lib/ghs";
import { fetchGhsByCas } from "@/lib/services/pubchem";
import { generateSafetySummary, AiServiceError } from "@/lib/services/ai";

// FR-04: إدارة المواد الكيميائية

function readMaterialForm(formData) {
  const data = {
    name: text(formData, "name"),
    casNumber: text(formData, "casNumber") || null,
    unit: text(formData, "unit"),
    minStock: number(formData, "minStock") ?? 0,
    hazardLevel: text(formData, "hazardLevel"),
    reactiveGroup: text(formData, "reactiveGroup") || null,
    notes: text(formData, "notes") || null,
  };

  const errors = {};
  if (!data.name) errors.name = "اسم المادة مطلوب";
  if (data.casNumber && !isValidCas(data.casNumber)) {
    errors.casNumber = "رقم CAS غير صحيح (مثال: 7681-52-9)";
  }
  if (!UNITS[data.unit]) errors.unit = "اختر وحدة القياس";
  if (Number.isNaN(data.minStock) || data.minStock < 0) {
    errors.minStock = "أدخل رقماً أكبر من أو يساوي صفر";
  }
  if (!HAZARD_LEVELS[data.hazardLevel]) errors.hazardLevel = "اختر درجة الخطورة";
  if (data.reactiveGroup && !REACTIVE_GROUPS[data.reactiveGroup]) {
    errors.reactiveGroup = "مجموعة غير معروفة";
  }

  if (Object.keys(errors).length) {
    throw new ValidationError("تحقق من الحقول المعلَّمة", errors);
  }
  return data;
}

// بيانات GHS التي أكّدها المستخدم في النموذج (FR-06) تصل كحقل مخفي
function readGhsField(formData) {
  const raw = text(formData, "ghs");
  if (!raw) return {};
  const ghs = JSON.parse(raw);
  return {
    ghsPictograms: JSON.stringify(ghs.pictograms ?? []),
    ghsSignalWord: ghs.signalWord ?? null,
    ghsHazards: JSON.stringify(ghs.hazards ?? []),
    ghsPrecautions: JSON.stringify(ghs.precautions ?? []),
    ghsSource: ghs.source ?? "إدخال يدوي",
    ghsFetchedAt: new Date(),
  };
}

async function ensureCasFree(casNumber, exceptId) {
  if (!casNumber) return;
  const existing = await db.material.findUnique({ where: { casNumber } });
  if (existing && existing.id !== exceptId) {
    throw new ValidationError("رقم CAS مسجّل لمادة أخرى", {
      casNumber: `مسجّل مسبقاً للمادة: ${existing.name}`,
    });
  }
}

export async function createMaterial(prevState, formData) {
  const result = await runAction(async () => {
    await authorize("materials.edit");
    const data = readMaterialForm(formData);
    await ensureCasFree(data.casNumber);
    const material = await db.material.create({
      data: { ...data, ...readGhsField(formData) },
    });
    revalidatePath("/materials");
    return { ok: true, id: material.id };
  });
  if (result.ok) redirect(`/materials/${result.id}`);
  return result;
}

export async function updateMaterial(materialId, prevState, formData) {
  const result = await runAction(async () => {
    await authorize("materials.edit");
    const data = readMaterialForm(formData);
    await ensureCasFree(data.casNumber, materialId);
    await db.material.update({
      where: { id: materialId },
      data: { ...data, ...readGhsField(formData) },
    });
    revalidatePath("/materials");
    return { ok: true };
  });
  if (result.ok) redirect(`/materials/${materialId}`);
  return result;
}

export async function deleteMaterial(materialId) {
  const result = await runAction(async () => {
    await authorize("materials.delete");
    const [formulaCount, batchCount] = await Promise.all([
      db.formulaItem.count({ where: { materialId } }),
      db.batch.count({ where: { materialId } }),
    ]);
    if (formulaCount > 0) {
      throw new ValidationError(`لا يمكن الحذف: المادة مستخدمة في ${formulaCount} خلطة`);
    }
    if (batchCount > 0) {
      throw new ValidationError("لا يمكن الحذف: للمادة دفعات مسجّلة في المخزون");
    }
    await db.material.delete({ where: { id: materialId } });
    revalidatePath("/materials");
    return { ok: true };
  });
  if (result.ok) redirect("/materials");
  return result;
}

// FR-06: جلب بيانات GHS من PubChem (للمعاينة قبل الحفظ)
export async function lookupGhs(casNumber) {
  return runAction(async () => {
    await authorize("ghs.fetch");
    if (!isValidCas(casNumber)) {
      throw new ValidationError("أدخل رقم CAS صحيحاً أولاً");
    }
    try {
      const result = await fetchGhsByCas(casNumber);
      if (result.status === "NOT_FOUND") {
        return { notFound: true, message: "لم يُعثر على هذا الرقم في PubChem، يمكنك الإدخال يدوياً" };
      }
      if (result.status === "NO_GHS") {
        return { notFound: true, message: "المادة موجودة في PubChem لكن بلا تصنيف GHS" };
      }
      return { ok: true, ghs: result };
    } catch (error) {
      console.error(error);
      throw new ValidationError("تعذّر الاتصال بـ PubChem، تحقق من الإنترنت وحاول مجدداً");
    }
  });
}

// FR-20 + FR-22: توليد ملخّص السلامة بالذكاء الاصطناعي وحفظه مع المادة
export async function generateMaterialSummary(materialId) {
  return runAction(async () => {
    await authorize("ai.generate");
    const material = await db.material.findUnique({ where: { id: materialId } });
    if (!material) throw new ValidationError("المادة غير موجودة");

    const ghs = readGhs(material);
    // لا نولّد ملخّصاً بلا بيانات موثوقة، حتى لا يؤلّف النموذج معلومات من عنده
    if (!ghs.hasData) {
      throw new ValidationError("اجلب بيانات الخطورة (GHS) للمادة أولاً من صفحة التعديل");
    }

    let summary;
    try {
      summary = await generateSafetySummary(material, ghs);
    } catch (error) {
      if (error instanceof AiServiceError) throw new ValidationError(error.message);
      throw error;
    }

    await db.material.update({
      where: { id: materialId },
      data: { safetySummary: summary, safetySummaryAt: new Date() },
    });
    revalidatePath(`/materials/${materialId}`);
    return { ok: true, message: "تم توليد ملخّص السلامة" };
  });
}
