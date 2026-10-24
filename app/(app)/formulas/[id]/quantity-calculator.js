"use client";

import { useState } from "react";
import { formatNumber } from "@/components/ui";

// FR-11: حساب الكمية المطلوبة من كل مكوّن لإنتاج كمية معيّنة
// الكمية المطلوبة = النسبة × الكمية الكلية ÷ 100
export default function QuantityCalculator({ items }) {
  const [total, setTotal] = useState("100");
  const quantity = Number(total) || 0;

  return (
    <div className="card overflow-x-auto">
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="total" className="label">الكمية المطلوب إنتاجها</label>
          <input
            id="total"
            type="number"
            min="0"
            step="any"
            className="input w-40"
            value={total}
            onChange={(e) => setTotal(e.target.value)}
          />
        </div>
        <p className="pb-2 text-sm text-gray-500">بنفس وحدة قياس المكوّنات</p>
      </div>

      <table className="table">
        <thead>
          <tr>
            <th>المكوّن</th>
            <th>النسبة</th>
            <th>الكمية المطلوبة</th>
            <th>المتوفرة</th>
            <th>النقص</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const required = (item.percentage * quantity) / 100;
            const shortage = Math.max(0, required - item.available);
            return (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>{item.percentage}%</td>
                <td>{formatNumber(required)} {item.unit}</td>
                <td>{formatNumber(item.available)} {item.unit}</td>
                <td className={shortage > 0 ? "font-semibold text-red-600" : "text-green-700"}>
                  {shortage > 0 ? `${formatNumber(shortage)} ${item.unit}` : "✓"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
