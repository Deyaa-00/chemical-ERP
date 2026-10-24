import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { updateFormula } from "@/actions/formulas";
import { PageHeader, Alert } from "@/components/ui";
import FormulaForm from "../../formula-form";

export const metadata = { title: "تعديل خلطة" };

export default async function EditFormulaPage({ params }) {
  await requirePermission("formulas.manage");
  const { id } = await params;
  const formula = await db.formula.findUnique({ where: { id: Number(id) }, include: { items: true } });
  if (!formula) notFound();
  if (formula.status === "ARCHIVED") redirect(`/formulas/${formula.id}`);

  const materials = await db.material.findMany({
    select: { id: true, name: true, reactiveGroup: true },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <PageHeader title={`تعديل: ${formula.name}`} />
      {formula.status === "APPROVED" && (
        <div className="mb-4">
          <Alert type="warning">الخلطة معتمدة. أي تعديل سيعيدها إلى حالة «مسودة» وتحتاج اعتماداً جديداً.</Alert>
        </div>
      )}
      <FormulaForm
        action={updateFormula.bind(null, formula.id)}
        formula={formula}
        materials={materials}
        cancelHref={`/formulas/${formula.id}`}
      />
    </>
  );
}
