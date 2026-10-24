import { requirePermission } from "@/lib/auth";
import { createLocation } from "@/actions/locations";
import { PageHeader } from "@/components/ui";
import LocationForm from "../location-form";

export const metadata = { title: "موقع جديد" };

export default async function NewLocationPage() {
  await requirePermission("locations.manage");
  return (
    <>
      <PageHeader title="موقع تخزين جديد" />
      <LocationForm action={createLocation} />
    </>
  );
}
