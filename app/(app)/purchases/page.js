import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { PURCHASE_STATUS } from "@/lib/constants";
import { PageHeader, StatusBadge, EmptyState, formatDate } from "@/components/ui";

export const metadata = { title: "طلبات الشراء" };

export default async function PurchasesPage({ searchParams }) {
  const user = await requirePermission("purchases.view");
  const { status = "" } = await searchParams;

  const orders = await db.purchaseOrder.findMany({
    where: PURCHASE_STATUS[status] ? { status } : {},
    include: { createdBy: { select: { name: true } }, _count: { select: { items: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <PageHeader title="طلبات الشراء" description="جديد ← موافَق عليه ← مستلَم">
        {can(user.role, "purchases.create") && (
          <Link href="/purchases/new" className="btn btn-primary">+ طلب شراء جديد</Link>
        )}
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/purchases" className={`btn ${!status ? "btn-primary" : "btn-secondary"}`}>الكل</Link>
        {Object.entries(PURCHASE_STATUS).map(([value, { label }]) => (
          <Link
            key={value}
            href={`/purchases?status=${value}`}
            className={`btn ${status === value ? "btn-primary" : "btn-secondary"}`}
          >
            {label}
          </Link>
        ))}
      </div>

      <div className="card overflow-x-auto p-0">
        {orders.length === 0 ? (
          <EmptyState>لا توجد طلبات</EmptyState>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>رقم الطلب</th>
                <th>المورّد</th>
                <th>عدد المواد</th>
                <th>الحالة</th>
                <th>أنشأه</th>
                <th>التاريخ</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-gray-50">
                  <td>
                    <Link href={`/purchases/${o.id}`} className="font-mono text-xs text-teal-700 hover:underline" dir="ltr">
                      {o.code}
                    </Link>
                  </td>
                  <td>{o.supplier ?? "—"}</td>
                  <td>{o._count.items}</td>
                  <td><StatusBadge map={PURCHASE_STATUS} value={o.status} /></td>
                  <td>{o.createdBy.name}</td>
                  <td>{formatDate(o.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
