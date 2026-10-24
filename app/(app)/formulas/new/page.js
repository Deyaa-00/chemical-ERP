import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { createFormula } from "@/actions/formulas";
import { PageHeader } from "@/components/ui";
import FormulaForm from "../formula-form";

export const metadata = { title: "خلطة جديدة" };

export default async function NewFormulaPage() {
  await requirePermission("formulas.manage");
  const materials = await db.material.findMany({
    select: { id: true, name: true, reactiveGroup: true },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <PageHeader title="خلطة جديدة" />
      <FormulaForm action={createFormula} materials={materials} cancelHref="/formulas" />
    </>
  );
}
