import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { updateMaterial } from "@/actions/materials";
import { PageHeader } from "@/components/ui";
import MaterialForm from "../../material-form";

export const metadata = { title: "تعديل مادة" };

export default async function EditMaterialPage({ params }) {
  await requirePermission("materials.edit");
  const { id } = await params;
  const material = await db.material.findUnique({ where: { id: Number(id) } });
  if (!material) notFound();

  return (
    <>
      <PageHeader title={`تعديل: ${material.name}`} />
      <MaterialForm
        action={updateMaterial.bind(null, material.id)}
        material={material}
        cancelHref={`/materials/${material.id}`}
      />
    </>
  );
}
