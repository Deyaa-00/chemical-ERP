"use client";

import Link from "next/link";
import { useFormAction } from "@/components/use-form-action";
import { LOCATION_TYPES } from "@/lib/constants";
import { FieldError, FormMessage } from "@/components/ui";

export default function LocationForm({ action, location }) {
  const [state, handleSubmit, pending] = useFormAction(action);
  const errors = state?.fieldErrors;

  return (
    <form onSubmit={handleSubmit} className="card max-w-lg space-y-4">
      <div>
        <label htmlFor="name" className="label">اسم الموقع *</label>
        <input id="name" name="name" className="input" defaultValue={location?.name} />
        <FieldError errors={errors} name="name" />
      </div>
      <div>
        <label htmlFor="type" className="label">النوع *</label>
        <select id="type" name="type" className="input" defaultValue={location?.type ?? "GENERAL"}>
          {Object.entries(LOCATION_TYPES).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <FieldError errors={errors} name="type" />
      </div>
      <div>
        <label htmlFor="description" className="label">الوصف</label>
        <input id="description" name="description" className="input" defaultValue={location?.description ?? ""} />
      </div>
      <FormMessage state={state} />
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "جارٍ الحفظ..." : "حفظ"}
        </button>
        <Link href="/locations" className="btn btn-secondary">إلغاء</Link>
      </div>
    </form>
  );
}
