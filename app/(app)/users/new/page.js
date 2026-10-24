import { requirePermission } from "@/lib/auth";
import { createUser } from "@/actions/users";
import { PageHeader } from "@/components/ui";
import UserForm from "../user-form";

export const metadata = { title: "مستخدم جديد" };

export default async function NewUserPage() {
  await requirePermission("users.manage");
  return (
    <>
      <PageHeader title="مستخدم جديد" />
      <UserForm action={createUser} />
    </>
  );
}
