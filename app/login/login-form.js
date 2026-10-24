"use client";

import { useFormAction } from "@/components/use-form-action";
import { login } from "@/actions/auth";

export default function LoginForm() {
  const [state, handleSubmit, pending] = useFormAction(login);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="username" className="label">اسم المستخدم</label>
        <input
          id="username"
          name="username"
          className="input"
          defaultValue={state?.username}
          autoComplete="username"
          autoFocus
        />
      </div>
      <div>
        <label htmlFor="password" className="label">كلمة المرور</label>
        <input
          id="password"
          name="password"
          type="password"
          className="input"
          autoComplete="current-password"
        />
      </div>

      {state?.error && (
        <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700" role="alert">
          {state.error}
        </p>
      )}

      <button type="submit" className="btn btn-primary w-full" disabled={pending}>
        {pending ? "جارٍ الدخول..." : "دخول"}
      </button>
    </form>
  );
}
