import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { UNITS } from "@/lib/constants";
import { getAlerts, startOfToday } from "@/lib/services/inventory";
import { PageHeader, Alert, EmptyState, formatDate, formatNumber } from "@/components/ui";
import ExpiryBadge from "@/components/expiry-badge";
import AlertsPanel from "@/components/alerts-panel";

export const metadata = { title: "المخزون والدفعات" };

const STATUS_FILTERS = {
  active: "الدفعات الصالحة",
  expired: "منتهية الصلاحية",
  empty: "مستهلكة بالكامل",
  all: "الكل",
};

export default async function InventoryPage({ searchParams }) {
  const user = await requirePermission("inventory.view");
  const { status = "active", location = "", created, updated, deleted } = await searchParams;
  const canEdit = can(user.role, "batches.edit");

  const where = {};
  if (status === "active") Object.assign(where, { quantity: { gt: 0 }, expiryDate: { gte: startOfToday() } });
  if (status === "expired") Object.assign(where, { quantity: { gt: 0 }, expiryDate: { lt: startOfToday() } });
  if (status === "empty") where.quantity = 0;
  if (location) where.locationId = Number(location);

  const [batches, locations, alerts] = await Promise.all([
    db.batch.findMany({
      where,
      include: { material: { select: { id: true, name: true, unit: true } }, location: { select: { name: true } } },
      orderBy: [{ expiryDate: "asc" }],
    }),
    db.storageLocation.findMany({ orderBy: { name: "asc" } }),
    getAlerts(),
  ]);

  return (
    <>
      <PageHeader title="المخزون والدفعات" description="كل كمية تدخل المخزون تُسجَّل كدفعة مستقلة بتاريخ صلاحيتها">
        {can(user.role, "batches.create") && (
          <Link href="/inventory/new" className="btn btn-primary">+ تسجيل دفعة</Link>
        )}
      </PageHeader>

      {created && (
        <div className="mb-4">
          <Alert type="success">تم تسجيل الدفعة <span dir="ltr">{created}</span></Alert>
        </div>
      )}
      {updated && (
        <div className="mb-4">
          <Alert type="success">تم تعديل الدفعة <span dir="ltr">{updated}</span></Alert>
        </div>
      )}
      {deleted && (
        <div className="mb-4">
          <Alert type="success">تم حذف الدفعة <span dir="ltr">{deleted}</span></Alert>
        </div>
      )}

      <section className="mb-6">
        <h2 className="mb-3 font-semibold">التنبيهات</h2>
        <AlertsPanel alerts={alerts} />
      </section>

      <form className="card mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="status" className="label">الحالة</label>
          <select id="status" name="status" className="input" defaultValue={status}>
            {Object.entries(STATUS_FILTERS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="location" className="label">الموقع</label>
          <select id="location" name="location" className="input" defaultValue={location}>
            <option value="">كل المواقع</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-primary">تصفية</button>
      </form>

      <div className="card overflow-x-auto p-0">
        {batches.length === 0 ? (
          <EmptyState>لا توجد دفعات مطابقة</EmptyState>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>رمز الدفعة</th>
                <th>المادة</th>
                <th>المتبقي / الأصلي</th>
                <th>تاريخ الصلاحية</th>
                <th>الموقع</th>
                <th>تاريخ الاستلام</th>
                {canEdit && <th></th>}
              </tr>
            </thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.id}>
                  <td className="font-mono text-xs" dir="ltr">{b.code}</td>
                  <td>
                    <Link href={`/materials/${b.material.id}`} className="text-teal-700 hover:underline">{b.material.name}</Link>
                  </td>
                  <td>
                    {formatNumber(b.quantity)} / {formatNumber(b.initialQuantity)} {UNITS[b.material.unit]}
                  </td>
                  <td><ExpiryBadge batch={b} /></td>
                  <td>{b.location?.name ?? "—"}</td>
                  <td>{formatDate(b.receivedAt)}</td>
                  {canEdit && (
                    <td>
                      <Link href={`/inventory/${b.id}/edit`} className="text-sm text-teal-700 hover:underline">تعديل</Link>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
