import { requireUser } from "@/lib/auth";
import { can, ROLE_LABELS } from "@/lib/permissions";
import { logout } from "@/actions/auth";
import SidebarNav from "@/components/sidebar-nav";

// القالب العام لكل صفحات النظام بعد تسجيل الدخول

const NAV_ITEMS = [
  { href: "/", label: "اللوحة الرئيسية", icon: "▦", permission: "dashboard.view" },
  { href: "/materials", label: "المواد الكيميائية", icon: "⚗", permission: "materials.view" },
  { href: "/formulas", label: "الخلطات", icon: "⚖", permission: "formulas.view" },
  { href: "/inventory", label: "المخزون والدفعات", icon: "▤", permission: "inventory.view" },
  { href: "/production", label: "أوامر الإنتاج", icon: "⚙", permission: "production.view" },
  { href: "/purchases", label: "طلبات الشراء", icon: "🛒", permission: "purchases.view" },
  { href: "/locations", label: "مواقع التخزين", icon: "⌂", permission: "locations.view" },
  { href: "/users", label: "المستخدمون", icon: "👤", permission: "users.manage" },
];

export default async function AppLayout({ children }) {
  const user = await requireUser();
  const items = NAV_ITEMS.filter((item) => can(user.role, item.permission)).map(
    ({ href, label, icon }) => ({ href, label, icon })
  );

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-60 shrink-0 flex-col border-l border-gray-200 bg-white p-4">
        <div className="mb-6 flex items-center gap-2 px-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-lg text-white">
            ⚗
          </span>
          <div className="leading-tight">
            <p className="text-sm font-bold">الخلطات والسلامة</p>
            <p className="text-xs text-gray-500" dir="ltr">Chemical ERP</p>
          </div>
        </div>

        <SidebarNav items={items} />

        <div className="mt-auto border-t border-gray-200 pt-4">
          <p className="px-2 text-sm font-medium">{user.name}</p>
          <p className="mb-3 px-2 text-xs text-gray-500">{ROLE_LABELS[user.role]}</p>
          <form action={logout}>
            <button type="submit" className="btn btn-secondary w-full">
              تسجيل الخروج
            </button>
          </form>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-6">{children}</main>
    </div>
  );
}
