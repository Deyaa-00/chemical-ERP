import { db } from "@/lib/db";
import { EXPIRY_WARNING_DAYS } from "@/lib/constants";

// منطق المخزون: الكميات المتوفرة، التنبيهات (FR-13)، وقاعدة FEFO (FR-14)

const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfToday() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function isExpired(batch, today = startOfToday()) {
  return new Date(batch.expiryDate) < today;
}

export function daysUntilExpiry(batch, today = startOfToday()) {
  return Math.round((new Date(batch.expiryDate) - today) / DAY_MS);
}

// الكمية المتوفرة لكل مادة = مجموع دفعاتها غير المنتهية الصلاحية
// تعيد Map: materialId -> الكمية
export async function getAvailableQuantities(materialIds, tx = db) {
  const where = {
    quantity: { gt: 0 },
    expiryDate: { gte: startOfToday() },
  };
  if (materialIds) where.materialId = { in: materialIds };

  const groups = await tx.batch.groupBy({
    by: ["materialId"],
    where,
    _sum: { quantity: true },
  });
  return new Map(groups.map((g) => [g.materialId, g._sum.quantity ?? 0]));
}

// FR-14: الدفعات الصالحة مرتبة من الأقرب لانتهاء الصلاحية
export async function getFefoBatches(materialId, tx = db) {
  return tx.batch.findMany({
    where: {
      materialId,
      quantity: { gt: 0 },
      expiryDate: { gte: startOfToday() },
    },
    orderBy: [{ expiryDate: "asc" }, { receivedAt: "asc" }],
  });
}

// FR-14: يوزّع الكمية المطلوبة على الدفعات حسب FEFO
// يعيد { allocations: [{ batch, quantity }], shortage }
export function allocateFefo(batches, required) {
  const allocations = [];
  let remaining = required;
  for (const batch of batches) {
    if (remaining <= 0) break;
    const take = Math.min(batch.quantity, remaining);
    allocations.push({ batch, quantity: take });
    remaining -= take;
  }
  return { allocations, shortage: remaining > 1e-9 ? remaining : 0 };
}

// FR-13: كل التنبيهات الحالية
export async function getAlerts() {
  const today = startOfToday();
  const warningLimit = new Date(today.getTime() + EXPIRY_WARNING_DAYS * DAY_MS);

  const [expiringBatches, materials, available] = await Promise.all([
    db.batch.findMany({
      where: { quantity: { gt: 0 }, expiryDate: { lte: warningLimit } },
      include: { material: { select: { id: true, name: true, unit: true } } },
      orderBy: { expiryDate: "asc" },
    }),
    db.material.findMany({
      where: { minStock: { gt: 0 } },
      select: { id: true, name: true, unit: true, minStock: true },
    }),
    getAvailableQuantities(),
  ]);

  const expired = [];
  const expiringSoon = [];
  for (const batch of expiringBatches) {
    if (isExpired(batch, today)) expired.push(batch);
    else expiringSoon.push({ ...batch, daysLeft: daysUntilExpiry(batch, today) });
  }

  const lowStock = materials
    .map((m) => ({ ...m, available: available.get(m.id) ?? 0 }))
    .filter((m) => m.available < m.minStock);

  return { expired, expiringSoon, lowStock };
}
