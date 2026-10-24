import { requirePermission } from "@/lib/auth";
import { createMaterial } from "@/actions/materials";
import { PageHeader } from "@/components/ui";
import MaterialForm from "../material-form";

export const metadata = { title: "مادة جديدة" };

export default async function NewMaterialPage() {
  await requirePermission("materials.edit");
  return (
    <>
      <PageHeader title="مادة جديدة" description="أدخل رقم CAS واضغط «جلب بيانات الخطورة» لتعبئة بيانات GHS تلقائياً" />
      <MaterialForm action={createMaterial} cancelHref="/materials" />
    </>
  );
}
