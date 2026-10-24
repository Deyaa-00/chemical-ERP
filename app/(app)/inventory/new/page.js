import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import BatchForm from "./batch-form";

export const metadata = { title: "تسجيل دفعة" };

export default async function NewBatchPage({ searchParams }) {
  await requirePermission("batches.create");
  const { material } = await searchParams;
  const [materials, locations] = await Promise.all([
    db.material.findMany({ select: { id: true, name: true, unit: true }, orderBy: { name: "asc" } }),
    db.storageLocation.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <>
      <PageHeader title="تسجيل دفعة" description="للمخزون الافتتاحي أو الاستلام خارج طلبات الشراء" />
      <BatchForm materials={materials} locations={locations} defaultMaterialId={material} />
    </>
  );
}
