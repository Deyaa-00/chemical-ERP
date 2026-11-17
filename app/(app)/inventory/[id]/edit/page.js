import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { updateBatch, deleteBatch } from "@/actions/inventory";
import { PageHeader } from "@/components/ui";
import ActionButton from "@/components/action-button";
import EditBatchForm from "./edit-batch-form";

export const metadata = { title: "تعديل دفعة" };

export default async function EditBatchPage({ params }) {
  const user = await requirePermission("batches.edit");
  const { id } = await params;
  const [batch, locations] = await Promise.all([
    db.batch.findUnique({
      where: { id: Number(id) },
      include: { material: { select: { name: true, unit: true } }, _count: { select: { consumptions: true } } },
    }),
    db.storageLocation.findMany({ orderBy: { name: "asc" } }),
  ]);
  if (!batch) notFound();

  // الحذف متاح فقط للدفعات التي لم يُصرف منها ولم تأتِ من طلب شراء
  const deletable = batch._count.consumptions === 0 && !batch.purchaseOrderId;

  return (
    <>
      <PageHeader title={`تعديل الدفعة ${batch.code}`} description={batch.material.name}>
        {can(user.role, "batches.delete") && deletable && (
          <ActionButton
            action={deleteBatch.bind(null, batch.id)}
            confirmMessage={`حذف الدفعة ${batch.code} نهائياً؟`}
            className="btn btn-danger"
          >
            حذف الدفعة
          </ActionButton>
        )}
      </PageHeader>
      <EditBatchForm action={updateBatch.bind(null, batch.id)} batch={batch} locations={locations} deletable={deletable} />
    </>
  );
}
