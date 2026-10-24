import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { HAZARD_LEVELS, UNITS } from "@/lib/constants";
import { readGhs } from "@/lib/ghs";
import { getAvailableQuantities } from "@/lib/services/inventory";
import { PageHeader, StatusBadge, EmptyState, formatNumber } from "@/components/ui";
import { Pictograms } from "@/components/ghs-display";

export const metadata = { title: "المواد الكيميائية" };

// FR-04 (القائمة) و FR-05 (البحث والتصفية)
export default async function MaterialsPage({ searchParams }) {
  const user = await requirePermission("materials.view");
  const { q = "", hazard = "" } = await searchParams;

  const where = {};
  if (q) {
    where.OR = [{ name: { contains: q } }, { casNumber: { contains: q } }];
  }
  if (HAZARD_LEVELS[hazard]) where.hazardLevel = hazard;

  const materials = await db.material.findMany({ where, orderBy: { name: "asc" } });
  const available = await getAvailableQuantities(materials.map((m) => m.id));

  return (
    <>
      <PageHeader title="المواد الكيميائية" description="المواد الخام المستخدمة في الخلطات">
        {can(user.role, "materials.edit") && (
          <Link href="/materials/new" className="btn btn-primary">+ مادة جديدة</Link>
        )}
      </PageHeader>

      {/* البحث: نموذج GET يضع القيم في الرابط ?q=...&hazard=... */}
      <form className="card mb-4 flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <label htmlFor="q" className="label">بحث بالاسم أو رقم CAS</label>
          <input id="q" name="q" className="input" defaultValue={q} />
        </div>
        <div>
          <label htmlFor="hazard" className="label">درجة الخطورة</label>
          <select id="hazard" name="hazard" className="input" defaultValue={hazard}>
            <option value="">الكل</option>
            {Object.entries(HAZARD_LEVELS).map(([value, { label }]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-primary">بحث</button>
        {(q || hazard) && <Link href="/materials" className="btn btn-secondary">مسح</Link>}
      </form>

      <div className="card overflow-x-auto p-0">
        {materials.length === 0 ? (
          <EmptyState>لا توجد مواد مطابقة</EmptyState>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>المادة</th>
                <th>رقم CAS</th>
                <th>الخطورة</th>
                <th>رموز GHS</th>
                <th>الكمية المتوفرة</th>
                <th>الحد الأدنى</th>
              </tr>
            </thead>
            <tbody>
              {materials.map((m) => {
                const qty = available.get(m.id) ?? 0;
                const low = m.minStock > 0 && qty < m.minStock;
                return (
                  <tr key={m.id} className="hover:bg-gray-50">
                    <td>
                      <Link href={`/materials/${m.id}`} className="font-medium text-teal-700 hover:underline">
                        {m.name}
                      </Link>
                    </td>
                    <td dir="ltr" className="text-right font-mono text-xs">{m.casNumber ?? "—"}</td>
                    <td><StatusBadge map={HAZARD_LEVELS} value={m.hazardLevel} /></td>
                    <td><Pictograms codes={readGhs(m).pictograms} size={28} /></td>
                    <td className={low ? "font-semibold text-orange-700" : ""}>
                      {formatNumber(qty)} {UNITS[m.unit]}
                    </td>
                    <td>{formatNumber(m.minStock)} {UNITS[m.unit]}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
