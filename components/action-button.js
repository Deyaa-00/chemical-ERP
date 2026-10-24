"use client";

import { useState, useTransition } from "react";
import { Alert } from "@/components/ui";

// زر ينفّذ عملية (Server Action) مع رسالة تأكيد اختيارية ويعرض نتيجتها
export default function ActionButton({ action, confirmMessage, className = "btn btn-secondary", children, pendingText = "جارٍ التنفيذ..." }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState(null);

  function handleClick() {
    if (confirmMessage && !confirm(confirmMessage)) return;
    setResult(null);
    startTransition(async () => {
      setResult(await action());
    });
  }

  return (
    <div className="inline-flex flex-col gap-2">
      <button type="button" onClick={handleClick} disabled={pending} className={className}>
        {pending ? pendingText : children}
      </button>
      {result?.error && <Alert type="error">{result.error}</Alert>}
      {result?.message && <Alert type="success">{result.message}</Alert>}
    </div>
  );
}
