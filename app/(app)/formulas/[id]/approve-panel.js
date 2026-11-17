"use client";

import { useState, useTransition } from "react";
import { Alert } from "@/components/ui";

// اعتماد الخلطة:
// 1) قائمة تحقق المخاطر: بنود مبنية من بيانات GHS للمكوّنات، ويجب تأكيدها كلها
// 2) عند وجود تعارض كيميائي يجب أن يؤكد المدير صراحةً ويُسجَّل اسمه (FR-10)
export default function ApprovePanel({ approveAction, hasConflicts, checklist }) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [checked, setChecked] = useState([]);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState(null);

  const allChecked = checklist.every((item) => checked.includes(item.id));

  function toggle(id) {
    setChecked((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  }

  function handleApprove() {
    setResult(null);
    startTransition(async () => setResult(await approveAction(acknowledged, checked)));
  }

  return (
    <div className="card space-y-3">
      <h2 className="font-semibold">اعتماد الخلطة</h2>

      <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
        <p className="text-sm font-semibold text-amber-900">
          قائمة تحقق المخاطر ({checked.length}/{checklist.length})
        </p>
        {checklist.map((item) => (
          <label key={item.id} className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={checked.includes(item.id)}
              onChange={() => toggle(item.id)}
            />
            <span>
              {item.text}
              {item.materials.length > 0 && (
                <span className="block text-xs text-gray-600">المواد: {item.materials.join("، ")}</span>
              )}
            </span>
          </label>
        ))}
      </div>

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
        disabled={pending || !allChecked || (hasConflicts && !acknowledged)}
      >
        {pending ? "جارٍ الاعتماد..." : "اعتماد الخلطة"}
      </button>
      {!allChecked && <p className="text-xs text-gray-500">أكّد كل بنود قائمة التحقق لتفعيل زر الاعتماد.</p>}
      {result?.error && <Alert type="error">{result.error}</Alert>}
    </div>
  );
}
