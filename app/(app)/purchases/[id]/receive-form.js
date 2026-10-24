"use client";

import { useFormAction } from "@/components/use-form-action";
import { FieldError, FormMessage } from "@/components/ui";

// FR-19: بيانات الاستلام لكل مادة: الكمية المستلمة، الصلاحية، الموقع
export default function ReceiveForm({ receiveAction, items, locations }) {
  const [state, handleSubmit, pending] = useFormAction(receiveAction);
  const errors = state?.fieldErrors;

  return (
    <form onSubmit={handleSubmit} className="card space-y-3 overflow-x-auto">
      <h2 className="font-semibold">استلام الطلب</h2>
      <table className="table">
        <thead>
          <tr>
            <th>المادة</th>
            <th>الكمية المستلمة</th>
            <th>تاريخ الصلاحية</th>
            <th>موقع التخزين</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td>{item.materialName}</td>
              <td>
                <input
                  aria-label={`الكمية المستلمة من ${item.materialName}`}
                  name={`quantity_${item.id}`}
                  type="number"
                  min="0"
                  step="any"
                  className="input w-28"
                  defaultValue={item.quantity}
                />
                <FieldError errors={errors} name={`quantity_${item.id}`} />
              </td>
              <td>
                <input
                  aria-label={`صلاحية ${item.materialName}`}
                  name={`expiry_${item.id}`}
                  type="date"
                  className="input"
                />
                <FieldError errors={errors} name={`expiry_${item.id}`} />
              </td>
              <td>
                <select aria-label={`موقع ${item.materialName}`} name={`location_${item.id}`} className="input" defaultValue="">
                  <option value="">— بدون —</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <FormMessage state={state} />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "جارٍ الاستلام..." : "تأكيد الاستلام وإضافة المخزون"}
      </button>
    </form>
  );
}
