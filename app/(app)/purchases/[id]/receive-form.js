"use client";

import { useFormAction } from "@/components/use-form-action";
import { FieldError, FormMessage } from "@/components/ui";

// FR-19: بيانات الاستلام لكل مادة: الكمية المستلمة، الصلاحية، الموقع
// يدعم الاستلام الجزئي: تُدخَل الكمية التي وصلت فعلاً (أو صفر إن لم يصل شيء من المادة)
export default function ReceiveForm({ receiveAction, items, locations, partial }) {
  const [state, handleSubmit, pending] = useFormAction(receiveAction);
  const errors = state?.fieldErrors;
  const pendingItems = items.filter((item) => item.remaining > 0);

  return (
    <form onSubmit={handleSubmit} className="card space-y-3 overflow-x-auto">
      <h2 className="font-semibold">{partial ? "استلام شحنة إضافية" : "استلام الطلب"}</h2>
      <p className="text-xs text-gray-500">
        أدخل الكمية التي وصلت فعلاً. إن وصل جزء فقط يبقى الطلب «مستلَماً جزئياً» ويمكن استلام الباقي لاحقاً.
        اترك الكمية صفراً للمادة التي لم يصل منها شيء.
      </p>
      <table className="table">
        <thead>
          <tr>
            <th>المادة</th>
            <th>المتبقي / المطلوب</th>
            <th>الكمية المستلمة الآن</th>
            <th>تاريخ الصلاحية</th>
            <th>موقع التخزين</th>
          </tr>
        </thead>
        <tbody>
          {pendingItems.map((item) => (
            <tr key={item.id}>
              <td>{item.materialName}</td>
              <td className="text-sm">
                {item.remaining} / {item.ordered} {item.unit}
              </td>
              <td>
                <input
                  aria-label={`الكمية المستلمة من ${item.materialName}`}
                  name={`quantity_${item.id}`}
                  type="number"
                  min="0"
                  max={item.remaining}
                  step="any"
                  className="input w-28"
                  defaultValue={item.remaining}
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
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="closeOrder" />
        إغلاق الطلب بعد هذا الاستلام (لن تصل بقية الكميات من المورّد)
      </label>
      <FormMessage state={state} />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "جارٍ الاستلام..." : "تأكيد الاستلام وإضافة المخزون"}
      </button>
    </form>
  );
}
