import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { LOCATION_TYPES } from "@/lib/constants";
import { deleteLocation } from "@/actions/locations";
import { PageHeader, EmptyState } from "@/components/ui";
import ActionButton from "@/components/action-button";

export const metadata = { title: "مواقع التخزين" };

export default async function LocationsPage() {
  const user = await requirePermission("locations.view");
  const canManage = can(user.role, "locations.manage");
  const locations = await db.storageLocation.findMany({
    include: { _count: { select: { batches: { where: { quantity: { gt: 0 } } } } } },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <PageHeader title="مواقع التخزين" description="الأماكن التي تُحفظ فيها دفعات المواد">
        {canManage && <Link href="/locations/new" className="btn btn-primary">+ موقع جديد</Link>}
      </PageHeader>

      <div className="card overflow-x-auto p-0">
        {locations.length === 0 ? (
          <EmptyState>لا توجد مواقع</EmptyState>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>الاسم</th>
                <th>النوع</th>
                <th>الوصف</th>
                <th>الدفعات الحالية</th>
                {canManage && <th></th>}
              </tr>
            </thead>
            <tbody>
              {locations.map((location) => (
                <tr key={location.id}>
                  <td className="font-medium">{location.name}</td>
                  <td>{LOCATION_TYPES[location.type]}</td>
                  <td>{location.description ?? "—"}</td>
                  <td>
                    <Link href={`/inventory?location=${location.id}`} className="text-teal-700 hover:underline">
                      {location._count.batches}
                    </Link>
                  </td>
                  {canManage && (
                    <td className="flex justify-end gap-2">
                      <Link href={`/locations/${location.id}/edit`} className="btn btn-secondary">تعديل</Link>
                      <ActionButton
                        action={deleteLocation.bind(null, location.id)}
                        confirmMessage="حذف هذا الموقع؟"
                        className="btn btn-danger"
                      >
                        حذف
                      </ActionButton>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
