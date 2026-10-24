import Link from "next/link";
import { UNITS, EXPIRY_WARNING_DAYS } from "@/lib/constants";
import { formatDate, formatNumber } from "@/components/ui";

// FR-13: التنبيهات بثلاثة ألوان: أحمر منتهية، أصفر تنتهي قريباً، برتقالي كمية منخفضة
export default function AlertsPanel({ alerts, limit }) {
  const { expired, expiringSoon, lowStock } = alerts;
  const slice = (list) => (limit ? list.slice(0, limit) : list);

  if (!expired.length && !expiringSoon.length && !lowStock.length) {
    return <p className="text-sm text-green-700">✓ لا توجد تنبيهات حالياً</p>;
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <AlertGroup title="منتهية الصلاحية" count={expired.length} color="border-red-300 bg-red-50 text-red-800">
        {slice(expired).map((b) => (
          <li key={b.id}>
            <Link href={`/materials/${b.material.id}`} className="hover:underline">{b.material.name}</Link>
            <span className="block text-xs opacity-80" dir="ltr">
              {b.code} · {formatNumber(b.quantity)} {UNITS[b.material.unit]} · {formatDate(b.expiryDate)}
            </span>
          </li>
        ))}
      </AlertGroup>

      <AlertGroup
        title={`تنتهي خلال ${EXPIRY_WARNING_DAYS} يوماً`}
        count={expiringSoon.length}
        color="border-yellow-300 bg-yellow-50 text-yellow-800"
      >
        {slice(expiringSoon).map((b) => (
          <li key={b.id}>
            <Link href={`/materials/${b.material.id}`} className="hover:underline">{b.material.name}</Link>
            <span className="block text-xs opacity-80">
              <span dir="ltr">{b.code}</span> · بعد {b.daysLeft} يوم
            </span>
          </li>
        ))}
      </AlertGroup>

      <AlertGroup title="كمية منخفضة" count={lowStock.length} color="border-orange-300 bg-orange-50 text-orange-800">
        {slice(lowStock).map((m) => (
          <li key={m.id}>
            <Link href={`/materials/${m.id}`} className="hover:underline">{m.name}</Link>
            <span className="block text-xs opacity-80">
              المتوفر {formatNumber(m.available)} من حد أدنى {formatNumber(m.minStock)} {UNITS[m.unit]}
            </span>
          </li>
        ))}
      </AlertGroup>
    </div>
  );
}

function AlertGroup({ title, count, color, children }) {
  return (
    <div className={`rounded-xl border p-4 ${color}`}>
      <p className="mb-2 font-semibold">
        {title} <span className="badge bg-white/70">{count}</span>
      </p>
      {count === 0 ? <p className="text-sm opacity-70">لا يوجد</p> : <ul className="space-y-2 text-sm">{children}</ul>}
    </div>
  );
}
