import { SEVERITY } from "@/lib/incompatibility-rules";

// عرض نتائج فحص التعارض الكيميائي (FR-10)
export default function ConflictList({ conflicts }) {
  if (!conflicts.length) return null;
  return (
    <div className="space-y-2">
      {conflicts.map((c, index) => (
        <div key={index} className={`rounded-lg border p-3 text-sm ${SEVERITY[c.severity].color}`}>
          <p className="font-semibold">
            ⚠ {c.severityLabel}: {c.materialA} + {c.materialB}
          </p>
          <p>
            {c.hazard} <span className="text-xs opacity-75">({c.groupA} مع {c.groupB})</span>
          </p>
        </div>
      ))}
    </div>
  );
}
