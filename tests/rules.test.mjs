// اختبارات القواعد الحسابية: CAS، التعارض، FEFO، الصلاحيات، كلمات المرور
import { test } from "node:test";
import assert from "node:assert/strict";
import "./setup.mjs";

const { isValidCas } = await import("@/lib/ghs");
const { checkIncompatibility } = await import("@/lib/services/incompatibility");
const { INCOMPATIBILITY_RULES, REACTIVE_GROUPS } = await import("@/lib/incompatibility-rules");
const { allocateFefo } = await import("@/lib/services/inventory");
const { can } = await import("@/lib/permissions");
const { hashPassword, verifyPassword } = await import("@/lib/password");
const { buildApprovalChecklist, missingChecklistItems } = await import("@/lib/services/approval-checklist");
const { describePrecaution } = await import("@/lib/ghs-precautions");

test("CAS: يقبل الأرقام الصحيحة", () => {
  for (const cas of ["7681-52-9", "7647-01-0", "64-17-5", "7732-18-5"]) assert.ok(isValidCas(cas), cas);
});
test("CAS: يرفض رقم تحقق خاطئاً أو شكلاً خاطئاً", () => {
  for (const cas of ["7681-52-8", "7681529", "abc", ""]) assert.ok(!isValidCas(cas), cas);
});

const groups = Object.keys(REACTIVE_GROUPS);
const material = (g) => ({ name: g, reactiveGroup: g });
test("التعارض: كل القواعد الـ 12 تُكتشف بالترتيبين", () => {
  assert.equal(INCOMPATIBILITY_RULES.length, 12);
  for (const { groups: [a, b], severity } of INCOMPATIBILITY_RULES) {
    for (const pair of [[a, b], [b, a]]) {
      const found = checkIncompatibility(pair.map(material));
      assert.equal(found.length, 1);
      assert.equal(found[0].severity, severity);
    }
  }
});
test("التعارض: لا إنذار كاذب على الأزواج التي بلا قاعدة", () => {
  let checked = 0;
  for (let i = 0; i < groups.length; i++) {
    for (let j = i; j < groups.length; j++) {
      const hasRule = INCOMPATIBILITY_RULES.some((r) => r.groups.includes(groups[i]) && r.groups.includes(groups[j]) && i !== j);
      if (hasRule) continue;
      assert.equal(checkIncompatibility([groups[i], groups[j]].map(material)).length, 0);
      checked++;
    }
  }
  assert.equal(checked, 54); // 66 زوجاً ممكناً - 12 قاعدة
});
test("التعارض: الأخطر يظهر أولاً، والمادة بلا مجموعة تُتجاهل", () => {
  const found = checkIncompatibility([material("OXIDIZERS"), material("HYPOCHLORITES"), material("ACIDS_STRONG"), { name: "x" }]);
  assert.deepEqual(found.map((c) => c.severity), ["DANGER", "WARNING"]);
});

test("FEFO: يستهلك الدفعة الأولى ثم ينتقل للتالية", () => {
  const { allocations, shortage } = allocateFefo([{ id: 1, quantity: 5 }, { id: 2, quantity: 10 }], 8);
  assert.deepEqual(allocations.map((a) => [a.batch.id, a.quantity]), [[1, 5], [2, 3]]);
  assert.equal(shortage, 0);
});
test("FEFO: يحسب النقص بدقة", () => {
  assert.equal(allocateFefo([{ id: 1, quantity: 5 }], 8).shortage, 3);
  assert.equal(allocateFefo([], 4).shortage, 4);
});
test("FEFO: أخطاء الفاصلة العائمة لا تُظهر نقصاً وهمياً", () => {
  assert.equal(allocateFefo([{ quantity: 0.1 }, { quantity: 0.2 }], 0.3).shortage, 0);
});

test("الصلاحيات: عمليات المدير ممنوعة على موظف المخزن", () => {
  for (const p of ["users.manage", "materials.delete", "formulas.manage", "production.create", "purchases.approve", "batches.edit", "batches.delete", "locations.manage"]) {
    assert.ok(can("ADMIN", p), p);
    assert.ok(!can("STOREKEEPER", p), p);
  }
});
test("الصلاحيات: صلاحية غير معرّفة ترمي خطأ", () => assert.throws(() => can("ADMIN", "nope")));

test("كلمة المرور: تُحفظ مشفّرة، ونفس الكلمة تعطي ناتجين مختلفين", async () => {
  const [a, b] = await Promise.all([hashPassword("secret"), hashPassword("secret")]);
  assert.ok(!a.includes("secret"));
  assert.notEqual(a, b);
  assert.ok(await verifyPassword("secret", a));
  assert.ok(!(await verifyPassword("Secret", a)));
});

test("قائمة التحقق: البنود تتبع مخاطر المكوّنات ولا تكتمل إلا بتأكيدها كلها", () => {
  const acid = { name: "حمض", reactiveGroup: "ACIDS_STRONG", ghsPictograms: '["GHS05"]', ghsFetchedAt: new Date() };
  const ids = buildApprovalChecklist([acid]).map((i) => i.id);
  assert.deepEqual(ids, ["corrosive", "acid-base-dilution", "percentages"]);
  assert.equal(missingChecklistItems([acid], ["corrosive"]).length, 2);
  assert.equal(missingChecklistItems([acid], ids).length, 0);
});
test("عبارات P: النص الرسمي للكود المركّب، والكود المجهول لا يُخمَّن", () => {
  assert.equal(describePrecaution("P403+P233"), "P403+P233: Store in a well-ventilated place. Keep container tightly closed.");
  assert.equal(describePrecaution("P999"), "P999");
});
