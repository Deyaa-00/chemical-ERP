import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { PURCHASE_STATUS, UNITS } from "@/lib/constants";
import { decidePurchaseOrder, receivePurchaseOrder } from "@/actions/purchases";
import { PageHeader, StatusBadge, Alert, formatDate, formatNumber } from "@/components/ui";
import DecisionPanel from "./decision-panel";
import ReceiveForm from "./receive-form";

export default async function PurchaseOrderPage({ params }) {
  const user = await requirePermission("purchases.view");
  const { id } = await params;
  const order = await db.purchaseOrder.findUnique({
    where: { id: Number(id) },
    include: {
      items: { include: { material: { select: { name: true, unit: true } } } },
      batches: { select: { id: true, code: true, materialId: true, initialQuantity: true, expiryDate: true } },
      createdBy: { select: { name: true } },
      decidedBy: { select: { name: true } },
      receivedBy: { select: { name: true } },
    },
  });
  if (!order) notFound();

  const locations =
    order.status === "APPROVED" ? await db.storageLocation.findMany({ orderBy: { name: "asc" } }) : [];

  return (
    <>
      <PageHeader title={`طلب الشراء ${order.code}`} description={order.supplier ? `المورّد: ${order.supplier}` : null}>
        <StatusBadge map={PURCHASE_STATUS} value={order.status} />
      </PageHeader>

      <div className="card mb-4 grid gap-2 text-sm sm:grid-cols-2">
        <p><span className="text-gray-500">أنشأه: </span>{order.createdBy.name} ({formatDate(order.createdAt)})</p>
        {order.decidedBy && (
          <p>
            <span className="text-gray-500">{order.status === "REJECTED" ? "رفضه: " : "وافق عليه: "}</span>
            {order.decidedBy.name} ({formatDate(order.decidedAt)})
          </p>
        )}
        {order.receivedBy && (
          <p><span className="text-gray-500">استلمه: </span>{order.receivedBy.name} ({formatDate(order.receivedAt)})</p>
        )}
        {order.notes && <p><span className="text-gray-500">ملاحظات: </span>{order.notes}</p>}
      </div>

      {order.status === "REJECTED" && (
        <div className="mb-4">
          <Alert type="error">سبب الرفض: {order.rejectReason}</Alert>
        </div>
      )}

      <div className="card mb-4 overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th>المادة</th>
              <th>الكمية المطلوبة</th>
              {order.status === "RECEIVED" && <th>الدفعة المسجّلة</th>}
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => {
              const batch = order.batches.find((b) => b.materialId === item.materialId);
              return (
                <tr key={item.id}>
                  <td>{item.material.name}</td>
                  <td>{formatNumber(item.quantity)} {UNITS[item.material.unit]}</td>
                  {order.status === "RECEIVED" && (
                    <td className="text-xs">
                      {batch ? (
                        <>
                          <span className="font-mono" dir="ltr">{batch.code}</span>: {formatNumber(batch.initialQuantity)}{" "}
                          {UNITS[item.material.unit]} (صلاحية {formatDate(batch.expiryDate)})
                        </>
                      ) : "—"}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {order.status === "NEW" && can(user.role, "purchases.approve") && (
        <DecisionPanel decideAction={decidePurchaseOrder.bind(null, order.id)} />
      )}
      {order.status === "NEW" && !can(user.role, "purchases.approve") && (
        <Alert type="info">بانتظار موافقة المدير.</Alert>
      )}

      {order.status === "APPROVED" && can(user.role, "purchases.receive") && (
        <ReceiveForm
          receiveAction={receivePurchaseOrder.bind(null, order.id)}
          locations={locations}
          items={order.items.map((item) => ({
            id: item.id,
            materialName: item.material.name,
            quantity: item.quantity,
          }))}
        />
      )}
    </>
  );
}
