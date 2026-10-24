"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// روابط القائمة الجانبية. تصل هنا مفلترة حسب صلاحيات المستخدم
export default function SidebarNav({ items }) {
  const pathname = usePathname();

  return (
    <nav className="space-y-1">
      {items.map((item) => {
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
              active
                ? "bg-teal-700 text-white"
                : "text-gray-700 hover:bg-gray-100"
            }`}
          >
            <span className="w-5 text-center">{item.icon}</span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
