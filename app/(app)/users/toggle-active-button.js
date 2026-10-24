"use client";

import { useTransition } from "react";
import { toggleUserActive } from "@/actions/users";

export default function ToggleActiveButton({ userId, active }) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    const question = active ? "تعطيل هذا المستخدم؟" : "تفعيل هذا المستخدم؟";
    if (!confirm(question)) return;
    startTransition(async () => {
      const result = await toggleUserActive(userId);
      if (result?.error) alert(result.error);
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending}
      className={`btn ${active ? "btn-danger" : "btn-primary"}`}
    >
      {active ? "تعطيل" : "تفعيل"}
    </button>
  );
}
