import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { FORMULA_STATUS } from "@/lib/constants";
import { checkIncompatibility } from "@/lib/services/incompatibility";
import { PageHeader, StatusBadge, Badge, EmptyState, formatDate } from "@/components/ui";

export const metadata = { title: "الخلطات" };

export default async function FormulasPage() {
  const user = await requirePermission("formulas.view");
  const formulas = await db.formula.findMany({
    include: { items: { include: { material: { select: { name: true, reactiveGroup: true } } } } },
    orderBy: { code: "asc" },
  });

  return (
    <>
      <PageHeader title="الخلطات" description="تركيبات المنتجات ونسب مكوّناتها">
        {can(user.role, "formulas.manage") && (
          <Link href="/formulas/new" className="btn btn-primary">+ خلطة جديدة</Link>
        )}
      </PageHeader>

      <div className="card overflow-x-auto p-0">
        {formulas.length === 0 ? (
          <EmptyState>لا توجد خلطات بعد</EmptyState>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>الرمز</th>
                <th>الاسم</th>
                <th>عدد المكوّنات</th>
                <th>الحالة</th>
                <th>السلامة</th>
                <th>آخر تعديل</th>
              </tr>
            </thead>
            <tbody>
              {formulas.map((f) => {
                const conflicts = checkIncompatibility(f.items.map((i) => i.material));
                return (
                  <tr key={f.id} className="hover:bg-gray-50">
                    <td className="font-mono text-xs" dir="ltr">{f.code}</td>
                    <td>
                      <Link href={`/formulas/${f.id}`} className="font-medium text-teal-700 hover:underline">
                        {f.name}
                      </Link>
                    </td>
                    <td>{f.items.length}</td>
                    <td><StatusBadge map={FORMULA_STATUS} value={f.status} /></td>
                    <td>
                      {conflicts.length > 0 ? (
                        <Badge className="bg-red-100 text-red-800">⚠ {conflicts.length} تعارض</Badge>
                      ) : (
                        <Badge className="bg-green-100 text-green-800">لا تعارض</Badge>
                      )}
                    </td>
                    <td>{formatDate(f.updatedAt)}</td>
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
