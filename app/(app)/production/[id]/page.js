import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { PRODUCTION_STATUS, UNITS } from "@/lib/constants";
import { planProduction, hasShortage } from "@/lib/services/production";
import { executeProductionOrder, cancelProductionOrder } from "@/actions/production";
import { PageHeader, StatusBadge, Alert, formatDate, formatNumber } from "@/components/ui";
import ActionButton from "@/components/action-button";

// عنوان تبويب المتصفح حسب السجل المعروض
export async function generateMetadata({ params }) {
  const { id } = await params;
  const record = await db.productionOrder.findUnique({ where: { id: Number(id) }, select: { code: true } });
  return { title: record ? `أمر إنتاج ${record.code}` : "أمر غير موجود" };
}

export default async function ProductionOrderPage({ params }) {
  const user = await requirePermission("production.view");
  const { id } = await params;
  const order = await db.productionOrder.findUnique({
    where: { id: Number(id) },
    include: {
      formula: { include: { items: { include: { material: { select: { name: true, unit: true } } } } } },
      createdBy: { select: { name: true } },
      executedBy: { select: { name: true } },
      consumptions: {
        include: { batch: { select: { code: true, expiryDate: true } }, material: { select: { name: true, unit: true } } },
      },
    },
  });
  if (!order) notFound();

  const isNew = order.status === "NEW";
  // للأوامر الجديدة نعرض خطة الخصم المقترحة حسب FEFO (FR-14)
  const plan = isNew ? await planProduction(order.formula.items, order.quantity) : null;

  return (
    <>
      <PageHeader title={`أمر الإنتاج ${order.code}`} description={`${order.formula.code} - ${order.formula.name}`}>
        <StatusBadge map={PRODUCTION_STATUS} value={order.status} />
      </PageHeader>

      <div className="card mb-4 grid gap-2 text-sm sm:grid-cols-2">
        <p><span className="text-gray-500">الكمية: </span>{formatNumber(order.quantity)}</p>
        <p><span className="text-gray-500">التاريخ المخطط: </span>{formatDate(order.plannedDate)}</p>
        <p><span className="text-gray-500">أنشأه: </span>{order.createdBy.name} ({formatDate(order.createdAt)})</p>
        {order.executedBy && (
          <p><span className="text-gray-500">نفّذه: </span>{order.executedBy.name} ({formatDate(order.executedAt)})</p>
        )}
        <p>
          <Link href={`/formulas/${order.formulaId}`} className="text-teal-700 hover:underline">عرض الخلطة</Link>
        </p>
      </div>

      {plan && (
        <>
          <h2 className="mb-2 font-semibold">خطة الخصم المقترحة (الأقرب لانتهاء الصلاحية أولاً)</h2>
          {hasShortage(plan) && (
            <div className="mb-3">
              <Alert type="error">المواد غير كافية حالياً لتنفيذ الأمر. راجع النقص أدناه.</Alert>
            </div>
          )}
          <div className="card mb-4 overflow-x-auto p-0">
            <table className="table">
              <thead>
                <tr>
                  <th>المادة</th>
                  <th>المطلوب</th>
                  <th>الدفعات التي ستُخصم منها</th>
                  <th>النقص</th>
                </tr>
              </thead>
              <tbody>
                {plan.map((line) => (
                  <tr key={line.materialId}>
                    <td>{line.materialName}</td>
                    <td>{formatNumber(line.required)} {UNITS[line.unit]}</td>
                    <td className="space-y-1">
                      {line.allocations.map((a) => (
                        <div key={a.batchId} className="text-xs">
                          <span className="font-mono" dir="ltr">{a.batchCode}</span>: {formatNumber(a.quantity)} {UNITS[line.unit]}
                          <span className="text-gray-500"> (صلاحية {formatDate(a.expiryDate)})</span>
                        </div>
                      ))}
                    </td>
                    <td className={line.shortage > 0 ? "font-semibold text-red-600" : "text-green-700"}>
                      {line.shortage > 0 ? `${formatNumber(line.shortage)} ${UNITS[line.unit]}` : "✓"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap gap-2">
            {can(user.role, "production.execute") && (
              <ActionButton
                action={executeProductionOrder.bind(null, order.id)}
                confirmMessage="تنفيذ الأمر وخصم الكميات من المخزون؟ لا يمكن التراجع عن هذه العملية."
                className="btn btn-primary"
              >
                تنفيذ الأمر وخصم المخزون
              </ActionButton>
            )}
            {can(user.role, "production.create") && (
              <ActionButton
                action={cancelProductionOrder.bind(null, order.id)}
                confirmMessage="إلغاء أمر الإنتاج؟"
                className="btn btn-secondary"
              >
                إلغاء الأمر
              </ActionButton>
            )}
          </div>
        </>
      )}

      {order.status === "DONE" && (
        <>
          <h2 className="mb-2 font-semibold">الدفعات المستخدمة (تتبّع الدفعات)</h2>
          <div className="card overflow-x-auto p-0">
            <table className="table">
              <thead>
                <tr>
                  <th>المادة</th>
                  <th>رمز الدفعة</th>
                  <th>الكمية المخصومة</th>
                  <th>صلاحية الدفعة</th>
                </tr>
              </thead>
              <tbody>
                {order.consumptions.map((c) => (
                  <tr key={c.id}>
                    <td>{c.material.name}</td>
                    <td className="font-mono text-xs" dir="ltr">{c.batch.code}</td>
                    <td>{formatNumber(c.quantity)} {UNITS[c.material.unit]}</td>
                    <td>{formatDate(c.batch.expiryDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
