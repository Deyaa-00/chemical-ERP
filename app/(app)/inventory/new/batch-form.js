"use client";

import Link from "next/link";
import { useFormAction } from "@/components/use-form-action";
import { createBatch } from "@/actions/inventory";
import { FieldError, FormMessage } from "@/components/ui";

export default function BatchForm({ materials, locations, defaultMaterialId }) {
  const [state, handleSubmit, pending] = useFormAction(createBatch);
  const errors = state?.fieldErrors;

  return (
    <form onSubmit={handleSubmit} className="card max-w-lg space-y-4">
      <div>
        <label htmlFor="materialId" className="label">المادة *</label>
        <select id="materialId" name="materialId" className="input" defaultValue={defaultMaterialId ?? ""}>
          <option value="">— اختر مادة —</option>
          {materials.map((m) => (
            <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>
          ))}
        </select>
        <FieldError errors={errors} name="materialId" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="quantity" className="label">الكمية *</label>
          <input id="quantity" name="quantity" type="number" step="any" min="0" className="input" />
          <FieldError errors={errors} name="quantity" />
        </div>
        <div>
          <label htmlFor="expiryDate" className="label">تاريخ الصلاحية *</label>
          <input id="expiryDate" name="expiryDate" type="date" className="input" />
          <FieldError errors={errors} name="expiryDate" />
        </div>
      </div>
      <div>
        <label htmlFor="locationId" className="label">موقع التخزين</label>
        <select id="locationId" name="locationId" className="input" defaultValue="">
          <option value="">— بدون —</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
      </div>
      <p className="text-xs text-gray-500">سيولّد النظام رمزاً فريداً للدفعة تلقائياً.</p>
      <FormMessage state={state} />
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "جارٍ الحفظ..." : "تسجيل الدفعة"}
        </button>
        <Link href="/inventory" className="btn btn-secondary">إلغاء</Link>
      </div>
    </form>
  );
}
