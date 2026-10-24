"use client";

import { useState, useTransition } from "react";
import { Alert } from "@/components/ui";

// اعتماد الخلطة. عند وجود تعارض يجب أن يؤكد المدير صراحةً (FR-10)
export default function ApprovePanel({ approveAction, hasConflicts }) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState(null);

  function handleApprove() {
    setResult(null);
    startTransition(async () => setResult(await approveAction(acknowledged)));
  }

  return (
    <div className="card space-y-3">
      <h2 className="font-semibold">اعتماد الخلطة</h2>
      {hasConflicts && (
        <label className="flex items-start gap-2 text-sm text-red-800">
          <input
            type="checkbox"
            className="mt-1"
            checked={acknowledged}
            onChange={(e) => setAcknowledged(e.target.checked)}
          />
          أؤكد أنني راجعت تحذيرات التعارض الكيميائي، وأتحمّل مسؤولية اعتماد هذه الخلطة. سيُسجَّل اسمي وتاريخ التأكيد.
        </label>
      )}
      <button
        type="button"
        className="btn btn-primary"
        onClick={handleApprove}
        disabled={pending || (hasConflicts && !acknowledged)}
      >
        {pending ? "جارٍ الاعتماد..." : "اعتماد الخلطة"}
      </button>
      {result?.error && <Alert type="error">{result.error}</Alert>}
    </div>
  );
}
