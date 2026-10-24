"use client";

import { useActionState, startTransition } from "react";

// غلاف لـ useActionState يمنع React من تفريغ النموذج بعد الإرسال،
// حتى لا يفقد المستخدم ما كتبه عند ظهور خطأ في التحقق.
// الاستخدام: <form onSubmit={handleSubmit}> بدلاً من <form action={...}>
export function useFormAction(action) {
  const [state, formAction, pending] = useActionState(action, null);

  function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  return [state, handleSubmit, pending];
}
