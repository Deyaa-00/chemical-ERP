import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { PageHeader, Alert } from "@/components/ui";
import ProductionForm from "./production-form";

export const metadata = { title: "أمر إنتاج جديد" };

export default async function NewProductionPage() {
  await requirePermission("production.create");
  const formulas = await db.formula.findMany({
    where: { status: "APPROVED" },
    select: { id: true, code: true, name: true },
    orderBy: { code: "asc" },
  });

  return (
    <>
      <PageHeader title="أمر إنتاج جديد" />
      {formulas.length === 0 ? (
        <Alert type="warning">لا توجد خلطات معتمدة. اعتمد خلطة أولاً من صفحة الخلطات.</Alert>
      ) : (
        <ProductionForm formulas={formulas} />
      )}
    </>
  );
}
