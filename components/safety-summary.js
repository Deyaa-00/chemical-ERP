"use client";

import { useState, useTransition } from "react";
import { Alert, formatDate } from "@/components/ui";

// FR-20: عرض ملخّص السلامة المولَّد بالذكاء الاصطناعي وزر توليده
export default function SafetySummary({ summary, generatedAt, canGenerate, generateAction }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState(null);

  function handleGenerate() {
    setResult(null);
    startTransition(async () => setResult(await generateAction()));
  }

  return (
    <div className="card mt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">🤖 ملخّص السلامة (مساعد ذكي)</h2>
        {canGenerate && (
          <button type="button" className="btn btn-primary" onClick={handleGenerate} disabled={pending}>
            {pending ? "جارٍ التوليد..." : summary ? "إعادة التوليد" : "توليد ملخّص السلامة"}
          </button>
        )}
      </div>

      {result?.error && <Alert type="error">{result.error}</Alert>}

      {summary ? (
        <>
          <SummaryText text={summary} />
          <p className="mt-3 text-xs text-gray-500">تاريخ التوليد: {formatDate(generatedAt)}</p>
        </>
      ) : (
        <p className="text-sm text-gray-500">
          {canGenerate ? "لم يُولَّد ملخّص بعد." : "يتطلب توليد الملخّص وجود بيانات GHS للمادة."}
        </p>
      )}

      <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
        هذا الملخّص استرشادي ومولَّد آلياً من بيانات GHS المحفوظة، ولا يُغني عن صحيفة بيانات السلامة الرسمية (SDS).
      </p>
    </div>
  );
}

// النموذج يرجع عناوين تبدأ بـ ## ونقاطاً تبدأ بـ -
function SummaryText({ text }) {
  return (
    <div className="space-y-1 text-sm leading-7">
      {text.split("\n").map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) return null;
        if (trimmed.startsWith("#")) {
          return <h3 key={index} className="mt-3 font-semibold text-teal-800">{trimmed.replace(/^#+\s*/, "")}</h3>;
        }
        if (/^[-*•]\s/.test(trimmed)) {
          return <p key={index} className="pr-4">• {trimmed.replace(/^[-*•]\s*/, "")}</p>;
        }
        return <p key={index}>{trimmed}</p>;
      })}
    </div>
  );
}
