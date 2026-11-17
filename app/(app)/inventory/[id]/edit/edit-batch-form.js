"use client";

import Link from "next/link";
import { useFormAction } from "@/components/use-form-action";
import { FieldError, FormMessage } from "@/components/ui";

// تاريخ بصيغة yyyy-mm-dd لحقل التاريخ
const toDateInput = (date) => new Date(date).toISOString().slice(0, 10);

export default function EditBatchForm({ action, batch, locations, deletable }) {
  const [state, handleSubmit, pending] = useFormAction(action);
  const errors = state?.fieldErrors;

  return (
    <form onSubmit={handleSubmit} className="card max-w-lg space-y-4">
      <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
        <p>المادة: <strong>{batch.material.name}</strong></p>
        <p>الكمية الأصلية: <strong>{batch.initialQuantity} {batch.material.unit}</strong></p>
        <p className="mt-1 text-xs">المادة والكمية الأصلية ورمز الدفعة لا تُعدَّل حفاظاً على تتبّع الدفعة.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="quantity" className="label">الكمية المتبقية *</label>
          <input id="quantity" name="quantity" type="number" step="any" min="0" max={batch.initialQuantity}
            className="input" defaultValue={batch.quantity} />
          <FieldError errors={errors} name="quantity" />
        </div>
        <div>
          <label htmlFor="expiryDate" className="label">تاريخ الصلاحية *</label>
          <input id="expiryDate" name="expiryDate" type="date" className="input" defaultValue={toDateInput(batch.expiryDate)} />
          <FieldError errors={errors} name="expiryDate" />
        </div>
      </div>
      <div>
        <label htmlFor="locationId" className="label">موقع التخزين</label>
        <select id="locationId" name="locationId" className="input" defaultValue={batch.locationId ?? ""}>
          <option value="">— بدون —</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
      </div>
      {!deletable && (
        <p className="text-xs text-gray-500">
          لا يمكن حذف هذه الدفعة لأنها مرتبطة بأوامر إنتاج أو بطلب شراء؛ يمكن تعديل كميتها فقط.
        </p>
      )}
      <FormMessage state={state} />
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "جارٍ الحفظ..." : "حفظ التعديل"}
        </button>
        <Link href="/inventory" className="btn btn-secondary">إلغاء</Link>
      </div>
    </form>
  );
}
