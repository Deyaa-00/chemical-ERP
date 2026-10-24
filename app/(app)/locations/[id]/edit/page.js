import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { updateLocation } from "@/actions/locations";
import { PageHeader } from "@/components/ui";
import LocationForm from "../../location-form";

export const metadata = { title: "تعديل موقع" };

export default async function EditLocationPage({ params }) {
  await requirePermission("locations.manage");
  const { id } = await params;
  const location = await db.storageLocation.findUnique({ where: { id: Number(id) } });
  if (!location) notFound();

  return (
    <>
      <PageHeader title={`تعديل: ${location.name}`} />
      <LocationForm action={updateLocation.bind(null, location.id)} location={location} />
    </>
  );
}
