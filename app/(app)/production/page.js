import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { PRODUCTION_STATUS } from "@/lib/constants";
import { PageHeader, StatusBadge, EmptyState, formatDate, formatNumber } from "@/components/ui";

export const metadata = { title: "أوامر الإنتاج" };

export default async function ProductionPage() {
  const user = await requirePermission("production.view");
  const orders = await db.productionOrder.findMany({
    include: { formula: { select: { code: true, name: true } }, createdBy: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <PageHeader title="أوامر الإنتاج" description="إنتاج كمية من خلطة معتمدة وخصم موادها من المخزون">
        {can(user.role, "production.create") && (
          <Link href="/production/new" className="btn btn-primary">+ أمر إنتاج جديد</Link>
        )}
      </PageHeader>

      <div className="card overflow-x-auto p-0">
        {orders.length === 0 ? (
          <EmptyState>لا توجد أوامر إنتاج بعد</EmptyState>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>رقم الأمر</th>
                <th>الخلطة</th>
                <th>الكمية</th>
                <th>التاريخ المخطط</th>
                <th>الحالة</th>
                <th>أنشأه</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-gray-50">
                  <td>
                    <Link href={`/production/${o.id}`} className="font-mono text-xs text-teal-700 hover:underline" dir="ltr">
                      {o.code}
                    </Link>
                  </td>
                  <td>{o.formula.code} - {o.formula.name}</td>
                  <td>{formatNumber(o.quantity)}</td>
                  <td>{formatDate(o.plannedDate)}</td>
                  <td><StatusBadge map={PRODUCTION_STATUS} value={o.status} /></td>
                  <td>{o.createdBy.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
