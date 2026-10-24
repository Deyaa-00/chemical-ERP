import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import PurchaseForm from "./purchase-form";

export const metadata = { title: "طلب شراء جديد" };

export default async function NewPurchasePage({ searchParams }) {
  await requirePermission("purchases.create");
  const { material } = await searchParams;
  const materials = await db.material.findMany({
    select: { id: true, name: true, unit: true },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <PageHeader title="طلب شراء جديد" />
      <PurchaseForm materials={materials} defaultMaterialId={material} />
    </>
  );
}
