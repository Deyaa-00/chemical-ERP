import { getFefoBatches, allocateFefo } from "@/lib/services/inventory";

// منطق الإنتاج: حساب احتياجات أمر الإنتاج من المواد وتوزيعها على الدفعات

// FR-11 + FR-14: لكل مكوّن نحسب الكمية المطلوبة، ثم نوزّعها على الدفعات
// الصالحة بدءاً من الأقرب لانتهاء الصلاحية (FEFO)
export async function planProduction(formulaItems, quantity, tx) {
  const plan = [];
  for (const item of formulaItems) {
    const required = (item.percentage * quantity) / 100;
    const batches = await getFefoBatches(item.materialId, tx);
    const { allocations, shortage } = allocateFefo(batches, required);
    plan.push({
      materialId: item.materialId,
      materialName: item.material.name,
      unit: item.material.unit,
      percentage: item.percentage,
      required,
      available: batches.reduce((sum, b) => sum + b.quantity, 0),
      allocations: allocations.map(({ batch, quantity }) => ({
        batchId: batch.id,
        batchCode: batch.code,
        expiryDate: batch.expiryDate,
        quantity,
      })),
      shortage,
    });
  }
  return plan;
}

export function hasShortage(plan) {
  return plan.some((line) => line.shortage > 0);
}
