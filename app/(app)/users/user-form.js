"use client";

import Link from "next/link";
import { useFormAction } from "@/components/use-form-action";
import { ROLE_LABELS } from "@/lib/permissions";
import { FieldError, FormMessage } from "@/components/ui";

// نموذج مشترك لإضافة مستخدم وتعديله
export default function UserForm({ action, user }) {
  const [state, handleSubmit, pending] = useFormAction(action);
  const errors = state?.fieldErrors;
  const isEdit = Boolean(user);

  return (
    <form onSubmit={handleSubmit} className="card max-w-lg space-y-4">
      <div>
        <label htmlFor="name" className="label">الاسم</label>
        <input id="name" name="name" className="input" defaultValue={user?.name} />
        <FieldError errors={errors} name="name" />
      </div>

      <div>
        <label htmlFor="username" className="label">اسم المستخدم</label>
        <input
          id="username"
          name="username"
          className="input"
          dir="ltr"
          defaultValue={user?.username}
        />
        <FieldError errors={errors} name="username" />
      </div>

      <div>
        <label htmlFor="role" className="label">الدور</label>
        <select id="role" name="role" className="input" defaultValue={user?.role ?? "STOREKEEPER"}>
          {Object.entries(ROLE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <FieldError errors={errors} name="role" />
      </div>

      <div>
        <label htmlFor="password" className="label">
          كلمة المرور {isEdit && <span className="text-gray-400">(اتركها فارغة للإبقاء على الحالية)</span>}
        </label>
        <input id="password" name="password" type="password" className="input" autoComplete="new-password" />
        <FieldError errors={errors} name="password" />
      </div>

      <FormMessage state={state} />

      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "جارٍ الحفظ..." : "حفظ"}
        </button>
        <Link href="/users" className="btn btn-secondary">إلغاء</Link>
      </div>
    </form>
  );
}
