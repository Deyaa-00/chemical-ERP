"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useFormAction } from "@/components/use-form-action";
import { lookupGhs } from "@/actions/materials";
import { UNITS, HAZARD_LEVELS } from "@/lib/constants";
import { REACTIVE_GROUPS } from "@/lib/incompatibility-rules";
import { suggestHazardLevel } from "@/lib/ghs";
import { FieldError, FormMessage, Alert } from "@/components/ui";
import { GhsDetails } from "@/components/ghs-display";

// نموذج مشترك لإضافة مادة وتعديلها (FR-04) مع جلب بيانات GHS (FR-06)
export default function MaterialForm({ action, material, cancelHref }) {
  const [state, handleSubmit, pending] = useFormAction(action);
  const errors = state?.fieldErrors;

  const [casNumber, setCasNumber] = useState(material?.casNumber ?? "");
  const [hazardLevel, setHazardLevel] = useState(material?.hazardLevel ?? "LOW");
  const [lookup, setLookup] = useState(null); // نتيجة PubChem قبل التأكيد
  const [confirmedGhs, setConfirmedGhs] = useState(null); // ما سيُحفظ
  const [looking, startLookup] = useTransition();

  function handleLookup() {
    setLookup(null);
    startLookup(async () => {
      setLookup(await lookupGhs(casNumber.trim()));
    });
  }

  function handleConfirm() {
    setConfirmedGhs(lookup.ghs);
    setHazardLevel(suggestHazardLevel(lookup.ghs.signalWord));
    setLookup(null);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="card grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="name" className="label">اسم المادة *</label>
          <input id="name" name="name" className="input" defaultValue={material?.name} />
          <FieldError errors={errors} name="name" />
        </div>

        <div>
          <label htmlFor="casNumber" className="label">رقم CAS</label>
          <div className="flex gap-2">
            <input
              id="casNumber"
              name="casNumber"
              className="input"
              dir="ltr"
              placeholder="7681-52-9"
              value={casNumber}
              onChange={(e) => setCasNumber(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-secondary shrink-0"
              onClick={handleLookup}
              disabled={looking || !casNumber.trim()}
            >
              {looking ? "جارٍ الجلب..." : "جلب بيانات الخطورة"}
            </button>
          </div>
          <FieldError errors={errors} name="casNumber" />
        </div>

        <div>
          <label htmlFor="unit" className="label">وحدة القياس *</label>
          <select id="unit" name="unit" className="input" defaultValue={material?.unit ?? "kg"}>
            {Object.entries(UNITS).map(([value, label]) => (
              <option key={value} value={value}>{label} ({value})</option>
            ))}
          </select>
          <FieldError errors={errors} name="unit" />
        </div>

        <div>
          <label htmlFor="minStock" className="label">الحد الأدنى للمخزون</label>
          <input
            id="minStock"
            name="minStock"
            type="number"
            step="any"
            min="0"
            className="input"
            defaultValue={material?.minStock ?? 0}
          />
          <FieldError errors={errors} name="minStock" />
        </div>

        <div>
          <label htmlFor="hazardLevel" className="label">درجة الخطورة *</label>
          <select
            id="hazardLevel"
            name="hazardLevel"
            className="input"
            value={hazardLevel}
            onChange={(e) => setHazardLevel(e.target.value)}
          >
            {Object.entries(HAZARD_LEVELS).map(([value, { label }]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <FieldError errors={errors} name="hazardLevel" />
        </div>

        <div>
          <label htmlFor="reactiveGroup" className="label">المجموعة التفاعلية</label>
          <select
            id="reactiveGroup"
            name="reactiveGroup"
            className="input"
            defaultValue={material?.reactiveGroup ?? ""}
          >
            <option value="">— غير محددة —</option>
            {Object.entries(REACTIVE_GROUPS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <p className="mt-1 text-xs text-gray-500">تُستخدم لفحص التعارض الكيميائي في الخلطات</p>
          <FieldError errors={errors} name="reactiveGroup" />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="notes" className="label">ملاحظات</label>
          <textarea id="notes" name="notes" rows={2} className="input" defaultValue={material?.notes ?? ""} />
        </div>
      </div>

      {/* نتيجة الجلب من PubChem - تُعرض للتأكيد قبل الحفظ */}
      {lookup?.error && <Alert type="error">{lookup.error}</Alert>}
      {lookup?.notFound && <Alert type="warning">{lookup.message}</Alert>}
      {lookup?.ok && (
        <div className="card border-teal-300">
          <h2 className="mb-3 font-semibold">بيانات الخطورة من PubChem: راجعها قبل الاعتماد</h2>
          <GhsDetails ghs={lookup.ghs} />
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn btn-primary" onClick={handleConfirm}>
              اعتماد هذه البيانات
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setLookup(null)}>
              تجاهل
            </button>
          </div>
        </div>
      )}
      {confirmedGhs && (
        <Alert type="success">
          تم اعتماد بيانات الخطورة، وستُحفظ مع المادة عند الضغط على «حفظ».
        </Alert>
      )}
      <input type="hidden" name="ghs" value={confirmedGhs ? JSON.stringify(confirmedGhs) : ""} />

      <FormMessage state={state} />

      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "جارٍ الحفظ..." : "حفظ"}
        </button>
        <Link href={cancelHref} className="btn btn-secondary">إلغاء</Link>
      </div>
    </form>
  );
}
