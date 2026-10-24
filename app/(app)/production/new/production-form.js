"use client";

import Link from "next/link";
import { useFormAction } from "@/components/use-form-action";
import { createProductionOrder } from "@/actions/production";
import { FieldError, FormMessage } from "@/components/ui";

export default function ProductionForm({ formulas }) {
  const [state, handleSubmit, pending] = useFormAction(createProductionOrder);
  const errors = state?.fieldErrors;

  return (
    <form onSubmit={handleSubmit} className="card max-w-lg space-y-4">
      <div>
        <label htmlFor="formulaId" className="label">الخلطة المعتمدة *</label>
        <select id="formulaId" name="formulaId" className="input" defaultValue="">
          <option value="">— اختر خلطة —</option>
          {formulas.map((f) => (
            <option key={f.id} value={f.id}>{f.code} - {f.name}</option>
          ))}
        </select>
        <FieldError errors={errors} name="formulaId" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="quantity" className="label">الكمية المطلوب إنتاجها *</label>
          <input id="quantity" name="quantity" type="number" min="0" step="any" className="input" />
          <FieldError errors={errors} name="quantity" />
        </div>
        <div>
          <label htmlFor="plannedDate" className="label">تاريخ الإنتاج المخطط</label>
          <input id="plannedDate" name="plannedDate" type="date" className="input" />
        </div>
      </div>
      <p className="text-xs text-gray-500">سيتحقق النظام من توفّر كل المواد في الدفعات الصالحة قبل إنشاء الأمر.</p>
      <FormMessage state={state} />
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "جارٍ الإنشاء..." : "إنشاء الأمر"}
        </button>
        <Link href="/production" className="btn btn-secondary">إلغاء</Link>
      </div>
    </form>
  );
}
