"use client";

import { useState, useTransition } from "react";
import { Alert } from "@/components/ui";

// FR-18: موافقة المدير أو رفضه مع سبب إلزامي للرفض
export default function DecisionPanel({ decideAction }) {
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState(null);

  function decide(approve) {
    setResult(null);
    startTransition(async () => setResult(await decideAction(approve, reason)));
  }

  return (
    <div className="card space-y-3">
      <h2 className="font-semibold">قرار المدير</h2>
      <div>
        <label htmlFor="reason" className="label">سبب الرفض (إلزامي عند الرفض)</label>
        <input id="reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn btn-primary" disabled={pending} onClick={() => decide(true)}>
          موافقة
        </button>
        <button type="button" className="btn btn-danger" disabled={pending} onClick={() => decide(false)}>
          رفض
        </button>
      </div>
      {result?.error && <Alert type="error">{result.error}</Alert>}
    </div>
  );
}
