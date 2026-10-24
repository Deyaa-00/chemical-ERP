"use client";

import Link from "next/link";
import { useState } from "react";
import { useFormAction } from "@/components/use-form-action";
import { createPurchaseOrder } from "@/actions/purchases";
import { FieldError, FormMessage } from "@/components/ui";

export default function PurchaseForm({ materials, defaultMaterialId }) {
  const [state, handleSubmit, pending] = useFormAction(createPurchaseOrder);
  const errors = state?.fieldErrors;
  const [rows, setRows] = useState([{ materialId: defaultMaterialId ?? "", quantity: "" }]);

  function updateRow(index, field, value) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="card grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="supplier" className="label">المورّد</label>
          <input id="supplier" name="supplier" className="input" />
        </div>
        <div>
          <label htmlFor="notes" className="label">ملاحظات</label>
          <input id="notes" name="notes" className="input" />
        </div>
      </div>

      <div className="card">
        <h2 className="mb-3 font-semibold">المواد المطلوبة</h2>
        <div className="space-y-2">
          {rows.map((row, index) => {
            const material = materials.find((m) => String(m.id) === String(row.materialId));
            return (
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
                <input
                  aria-label={`كمية المادة ${index + 1}`}
                  type="number"
                  min="0"
                  step="any"
                  className="input w-32"
                  value={row.quantity}
                  onChange={(e) => updateRow(index, "quantity", e.target.value)}
                />
                <span className="w-10 text-sm text-gray-500">{material?.unit}</span>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setRows((current) => current.filter((_, i) => i !== index))}
                  disabled={rows.length === 1}
                  aria-label="حذف المادة"
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          className="btn btn-secondary mt-3"
          onClick={() => setRows((current) => [...current, { materialId: "", quantity: "" }])}
        >
          + إضافة مادة
        </button>
        <FieldError errors={errors} name="items" />
        <input type="hidden" name="items" value={JSON.stringify(rows)} />
      </div>

      <FormMessage state={state} />
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "جارٍ الإنشاء..." : "إنشاء الطلب"}
        </button>
        <Link href="/purchases" className="btn btn-secondary">إلغاء</Link>
      </div>
    </form>
  );
}
