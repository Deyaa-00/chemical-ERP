import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/permissions";
import { PageHeader, Badge, formatDate } from "@/components/ui";
import ToggleActiveButton from "./toggle-active-button";

export const metadata = { title: "المستخدمون" };

export default async function UsersPage() {
  const currentUser = await requirePermission("users.manage");
  const users = await db.user.findMany({ orderBy: { createdAt: "asc" } });

  return (
    <>
      <PageHeader title="المستخدمون" description="إدارة حسابات المستخدمين وأدوارهم">
        <Link href="/users/new" className="btn btn-primary">+ مستخدم جديد</Link>
      </PageHeader>

      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th>الاسم</th>
              <th>اسم المستخدم</th>
              <th>الدور</th>
              <th>الحالة</th>
              <th>تاريخ الإنشاء</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className={user.active ? "" : "text-gray-400"}>
                <td className="font-medium">{user.name}</td>
                <td dir="ltr" className="text-right">{user.username}</td>
                <td>{ROLE_LABELS[user.role]}</td>
                <td>
                  {user.active ? (
                    <Badge className="bg-green-100 text-green-800">فعّال</Badge>
                  ) : (
                    <Badge className="bg-gray-100 text-gray-600">معطّل</Badge>
                  )}
                </td>
                <td>{formatDate(user.createdAt)}</td>
                <td className="flex justify-end gap-2">
                  <Link href={`/users/${user.id}/edit`} className="btn btn-secondary">
                    تعديل
                  </Link>
                  {user.id !== currentUser.id && (
                    <ToggleActiveButton userId={user.id} active={user.active} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
