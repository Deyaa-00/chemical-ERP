import { requirePermission } from "@/lib/auth";
import { PageHeader, Alert } from "@/components/ui";

// FR-21: اللوحة الرئيسية (تُستكمل لاحقاً بالإحصائيات والتنبيهات)
export default async function DashboardPage({ searchParams }) {
  const user = await requirePermission("dashboard.view");
  const { denied } = await searchParams;

  return (
    <>
      <PageHeader title={`أهلاً ${user.name}`} description="اللوحة الرئيسية" />
      {denied && <Alert type="error">لا تملك صلاحية للوصول إلى تلك الصفحة</Alert>}
    </>
  );
}
