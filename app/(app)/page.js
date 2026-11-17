import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { getAlerts } from "@/lib/services/inventory";
import { PageHeader, Alert } from "@/components/ui";
import AlertsPanel from "@/components/alerts-panel";

export const metadata = { title: "اللوحة الرئيسية" };

// FR-21: اللوحة الرئيسية: الإحصائيات وآخر التنبيهات
export default async function DashboardPage({ searchParams }) {
  const user = await requirePermission("dashboard.view");
  const { denied } = await searchParams;

  const [materials, approvedFormulas, draftFormulas, openPurchases, newProduction, alerts] = await Promise.all([
    db.material.count(),
    db.formula.count({ where: { status: "APPROVED" } }),
    db.formula.count({ where: { status: "DRAFT" } }),
    db.purchaseOrder.count({ where: { status: { in: ["NEW", "APPROVED", "PARTIAL"] } } }),
    db.productionOrder.count({ where: { status: "NEW" } }),
    getAlerts(),
  ]);

  const alertCount = alerts.expired.length + alerts.expiringSoon.length + alerts.lowStock.length;

  const stats = [
    { label: "المواد الكيميائية", value: materials, href: "/materials" },
    { label: "الخلطات المعتمدة", value: approvedFormulas, note: draftFormulas ? `${draftFormulas} مسودة` : null, href: "/formulas" },
    { label: "طلبات شراء مفتوحة", value: openPurchases, href: "/purchases" },
    { label: "أوامر إنتاج جديدة", value: newProduction, href: "/production" },
    { label: "التنبيهات", value: alertCount, href: "/inventory", warn: alertCount > 0 },
  ];

  return (
    <>
      <PageHeader title={`أهلاً ${user.name}`} description="نظرة عامة على المعمل" />

      {denied && (
        <div className="mb-4">
          <Alert type="error">لا تملك صلاحية للوصول إلى تلك الصفحة</Alert>
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className="card transition hover:border-teal-400">
            <p className="text-sm text-gray-500">{stat.label}</p>
            <p className={`mt-1 text-3xl font-bold ${stat.warn ? "text-orange-600" : "text-teal-800"}`}>
              {stat.value}
            </p>
            {stat.note && <p className="text-xs text-gray-500">{stat.note}</p>}
          </Link>
        ))}
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">آخر التنبيهات</h2>
          <Link href="/inventory" className="text-sm text-teal-700 hover:underline">كل المخزون ←</Link>
        </div>
        <AlertsPanel alerts={alerts} limit={5} />
      </section>
    </>
  );
}
