import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { updateUser } from "@/actions/users";
import { PageHeader } from "@/components/ui";
import UserForm from "../../user-form";

export const metadata = { title: "تعديل مستخدم" };

export default async function EditUserPage({ params }) {
  await requirePermission("users.manage");
  const { id } = await params;
  const user = await db.user.findUnique({
    where: { id: Number(id) },
    select: { id: true, name: true, username: true, role: true },
  });
  if (!user) notFound();

  return (
    <>
      <PageHeader title={`تعديل: ${user.name}`} />
      <UserForm action={updateUser.bind(null, user.id)} user={user} />
    </>
  );
}
