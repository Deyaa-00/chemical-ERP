import { PICTOGRAMS, SIGNAL_WORDS, pictogramUrl } from "@/lib/ghs";

// عرض رموز الخطر بصورها الرسمية مع اسمها بالعربية
export function Pictograms({ codes, size = 48 }) {
  if (!codes?.length) return null;
  return (
    <div className="flex flex-wrap gap-3">
      {codes.map((code) => (
        <figure key={code} className="flex flex-col items-center gap-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pictogramUrl(code)} alt={PICTOGRAMS[code] ?? code} width={size} height={size} />
          <figcaption className="text-xs text-gray-600">{PICTOGRAMS[code] ?? code}</figcaption>
        </figure>
      ))}
    </div>
  );
}

// عرض بيانات GHS كاملة: الرموز، كلمة التنبيه، عبارات الخطر والوقاية
export function GhsDetails({ ghs }) {
  const notClassified = !ghs.pictograms.length && !ghs.hazards.length;

  return (
    <div className="space-y-4">
      {notClassified ? (
        <p className="text-sm text-gray-600">المادة غير مصنّفة كخطرة وفق GHS.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-6">
            <Pictograms codes={ghs.pictograms} />
            {ghs.signalWord && (
              <span
                className={`badge text-sm ${
                  ghs.signalWord === "Danger" ? "bg-red-600 text-white" : "bg-orange-400 text-white"
                }`}
              >
                {SIGNAL_WORDS[ghs.signalWord] ?? ghs.signalWord} ({ghs.signalWord})
              </span>
            )}
          </div>

          {ghs.hazards.length > 0 && (
            <div>
              <p className="mb-1 text-sm font-semibold">عبارات الخطر (H-Statements)</p>
              <ul className="space-y-1 text-sm" dir="ltr">
                {ghs.hazards.map((h) => (
                  <li key={h.code}>
                    <span className="font-mono font-semibold">{h.code}</span>: {h.text}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {ghs.precautions.length > 0 && (
            <div>
              <p className="mb-1 text-sm font-semibold">رموز عبارات الوقاية (P-Statements)</p>
              <p className="font-mono text-xs text-gray-600" dir="ltr">{ghs.precautions.join(", ")}</p>
            </div>
          )}
        </>
      )}
      {ghs.source && (
        <p className="text-xs text-gray-500">
          المصدر: <span dir="ltr">{ghs.source}</span>
        </p>
      )}
    </div>
  );
}
