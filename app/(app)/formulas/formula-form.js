"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useFormAction } from "@/components/use-form-action";
import { checkIncompatibility, unclassifiedMaterials } from "@/lib/services/incompatibility";
import { FieldError, FormMessage, Alert } from "@/components/ui";
import ConflictList from "@/components/conflict-list";

// نموذج الخلطة (FR-08) مع حساب المجموع مباشرة (FR-09)
// وفحص التعارض أثناء الإدخال (FR-10)
export default function FormulaForm({ action, formula, materials, cancelHref }) {
  const [state, handleSubmit, pending] = useFormAction(action);
  const errors = state?.fieldErrors;

  const [rows, setRows] = useState(
    formula?.items.map((item) => ({ materialId: String(item.materialId), percentage: String(item.percentage) })) ?? [
      { materialId: "", percentage: "" },
    ]
  );

  const total = rows.reduce((sum, row) => sum + (Number(row.percentage) || 0), 0);
  const totalOk = Math.abs(total - 100) <= 0.01;

  const selected = useMemo(
    () => rows.map((row) => materials.find((m) => String(m.id) === row.materialId)).filter(Boolean),
    [rows, materials]
  );
  const conflicts = checkIncompatibility(selected);
  const unclassified = unclassifiedMaterials(selected);

  function updateRow(index, field, value) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="card grid gap-4 md:grid-cols-3">
        <div>
          <label htmlFor="code" className="label">رمز الخلطة *</label>
          <input id="code" name="code" className="input" dir="ltr" placeholder="F-004" defaultValue={formula?.code} />
          <FieldError errors={errors} name="code" />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="name" className="label">اسم الخلطة *</label>
          <input id="name" name="name" className="input" defaultValue={formula?.name} />
          <FieldError errors={errors} name="name" />
        </div>
        <div className="md:col-span-3">
          <label htmlFor="description" className="label">الوصف</label>
          <textarea id="description" name="description" rows={2} className="input" defaultValue={formula?.description ?? ""} />
        </div>
      </div>

      <div className="card">
        <h2 className="mb-3 font-semibold">المكوّنات</h2>
        <div className="space-y-2">
          {rows.map((row, index) => (
            <div key={index} className="flex items-center gap-2">
              <select
                aria-label={`المادة ${index + 1}`}
                className="input flex-1"
                value={row.materialId}
                onChange={(e) => updateRow(index, "materialId", e.target.value)}
              >
                <option value="">— اختر مادة —</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
              <div className="relative w-32">
                <input
                  aria-label={`نسبة المادة ${index + 1}`}
                  type="number"
                  step="any"
                  min="0"
                  className="input pl-7"
                  value={row.percentage}
                  onChange={(e) => updateRow(index, "percentage", e.target.value)}
                />
                <span className="absolute left-2 top-2 text-sm text-gray-400">%</span>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setRows((current) => current.filter((_, i) => i !== index))}
                disabled={rows.length === 1}
                aria-label="حذف المكوّن"
              >
                ✕
              </button>
            </div>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setRows((current) => [...current, { materialId: "", percentage: "" }])}
          >
            + إضافة مكوّن
          </button>
          <p className={`text-sm font-semibold ${totalOk ? "text-green-700" : "text-red-600"}`}>
            المجموع: {Number(total.toFixed(3))}% {totalOk ? "✓" : "(يجب أن يساوي 100%)"}
          </p>
        </div>
        <FieldError errors={errors} name="items" />
        <input type="hidden" name="items" value={JSON.stringify(rows)} />
      </div>

      {conflicts.length > 0 && (
        <div className="card space-y-3 border-red-300">
          <h2 className="font-semibold text-red-700">تحذير: تعارض كيميائي بين المكوّنات</h2>
          <ConflictList conflicts={conflicts} />
          <p className="text-xs text-gray-600">
            يمكن حفظ الخلطة كمسودة، لكن اعتمادها يتطلب تأكيداً صريحاً من المدير.
          </p>
        </div>
      )}
      {unclassified.length > 0 && (
        <Alert type="info">
          لم تُحدَّد المجموعة التفاعلية لهذه المواد فلم يشملها فحص التعارض: {unclassified.join("، ")}
        </Alert>
      )}

      <FormMessage state={state} />

      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "جارٍ الحفظ..." : "حفظ كمسودة"}
        </button>
        <Link href={cancelHref} className="btn btn-secondary">إلغاء</Link>
      </div>
    </form>
  );
}
