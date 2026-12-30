// اختبارات تكاملية: تشغّل العمليات (Server Actions) الحقيقية على قاعدة بيانات مؤقتة
import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { db, makeUser, signInAs, form, redirectOf, inDays, jar, PASSWORD } from "./setup.mjs";

const auth = await import("@/actions/auth");
const formulas = await import("@/actions/formulas");
const production = await import("@/actions/production");
const purchases = await import("@/actions/purchases");
const { getFefoBatches, getAlerts } = await import("@/lib/services/inventory");
const { getCurrentUser } = await import("@/lib/auth");

let admin, keeper, bleach, acid, water;
let n = 0;
const batch = (m, quantity, days, extra = {}) =>
  db.batch.create({ data: { code: `T-${++n}`, materialId: m.id, initialQuantity: quantity, quantity, expiryDate: inDays(days), ...extra } });
const items = (...pairs) => JSON.stringify(pairs.map(([m, percentage]) => ({ materialId: m.id, percentage })));
const newFormula = async (code, ...pairs) => {
  const { url, result } = await redirectOf(formulas.createFormula(null, form({ code, name: code, items: items(...pairs) })));
  return { id: url && Number(url.split("/").pop()), result };
};
const approve = (id, ack = true) =>
  formulas.approveFormula(id, ack, ["corrosive", "flammable", "toxic", "oxidizer", "acid-base-dilution", "environment", "no-ghs", "unclassified", "percentages"]);

before(async () => {
  admin = await makeUser("admin1", "ADMIN");
  keeper = await makeUser("keeper1", "STOREKEEPER");
  await makeUser("disabled1", "ADMIN", false);
  const mat = (name, reactiveGroup) => db.material.create({ data: { name, unit: "kg", hazardLevel: "LOW", reactiveGroup } });
  bleach = await mat("bleach", "HYPOCHLORITES");
  acid = await mat("acid", "ACIDS_STRONG");
  water = await mat("water", "INERT");
});
beforeEach(() => signInAs(admin));

test("الدخول: بيانات صحيحة تنشئ جلسة", async () => {
  jar().clear();
  const { url } = await redirectOf(auth.login(null, form({ username: "admin1", password: PASSWORD })));
  assert.equal(url, "/");
  assert.equal((await getCurrentUser()).username, "admin1");
});
test("الدخول: نفس الرسالة لكل أسباب الفشل، ولا تُنشأ جلسة", async () => {
  jar().clear();
  const tries = [["admin1", "wrong"], ["nobody", PASSWORD], ["disabled1", PASSWORD], ["' OR 1=1 --", "x"]];
  for (const [username, password] of tries) {
    const r = await auth.login(null, form({ username, password }));
    assert.equal(r.error, "بيانات الدخول غير صحيحة");
  }
  assert.equal(jar().size, 0);
});
test("الجلسة: أي تعديل على الكوكي يبطلها", async () => {
  const [data, sig] = jar().get("session").split(".");
  const forged = Buffer.from(JSON.stringify({ userId: admin.id, exp: Date.now() + 1e9 })).toString("base64url");
  jar().set("session", `${forged}.${sig}`);
  assert.equal(await getCurrentUser(), null);
  jar().set("session", data);
  assert.equal(await getCurrentUser(), null);
});

test("الخلطة: تُرفض إذا لم يكن مجموع النسب 100%", async () => {
  for (const pct of [30, 40.02, 39.98]) {
    const { result } = await newFormula("BAD", [bleach, 60], [water, pct]);
    assert.match(result.error, /100%/);
  }
  assert.equal(await db.formula.count({ where: { code: "BAD" } }), 0);
});
test("الخلطة: تُقبل عند 100% بما فيها الكسور", async () => {
  assert.ok((await newFormula("F-OK", [bleach, 33.33], [acid, 33.33], [water, 33.34])).id);
});
test("الاعتماد: التعارض يمنع الاعتماد حتى يؤكد المدير، ويُسجَّل اسمه", async () => {
  const { id } = await newFormula("F-CONF", [bleach, 50], [acid, 50]);
  assert.match((await approve(id, false)).error, /تعارض/);
  assert.equal((await approve(id, true)).ok, true);
  const f = await db.formula.findUnique({ where: { id } });
  assert.equal(f.status, "APPROVED");
  assert.equal(f.conflictAckById, admin.id);
});
test("الاعتماد: لا يتم دون إكمال قائمة التحقق", async () => {
  const { id } = await newFormula("F-CHK", [water, 100]);
  assert.match((await formulas.approveFormula(id, true, [])).error, /قائمة تحقق/);
});
test("الصلاحيات: موظف المخزن لا ينشئ خلطة ولا يعتمدها", async () => {
  await signInAs(keeper);
  assert.match((await newFormula("F-NO", [water, 100])).result.error, /صلاحية/);
});

test("FEFO: يتجاهل المنتهي والفارغ ويرتّب حسب الأقرب انتهاءً", async () => {
  const m = await db.material.create({ data: { name: "fefo", unit: "kg", hazardLevel: "LOW" } });
  const far = await batch(m, 10, 90);
  const near = await batch(m, 10, 5);
  await batch(m, 10, -1);
  await batch(m, 0, 2);
  const today = await batch(m, 10, 0);
  assert.deepEqual((await getFefoBatches(m.id)).map((b) => b.id), [today.id, near.id, far.id]);
});

test("الإنتاج: يخصم حسب FEFO ويسجّل الدفعات، ولا يُنفَّذ مرتين", async () => {
  const far = await batch(water, 50, 60);
  const near = await batch(water, 5, 3);
  const { id } = await newFormula("F-PROD", [water, 100]);
  await approve(id);
  const { url } = await redirectOf(production.createProductionOrder(null, form({ formulaId: String(id), quantity: "8" })));
  const orderId = Number(url.split("/").pop());
  assert.equal((await production.executeProductionOrder(orderId)).ok, true);
  assert.equal((await db.batch.findUnique({ where: { id: near.id } })).quantity, 0);
  assert.equal((await db.batch.findUnique({ where: { id: far.id } })).quantity, 47);
  assert.equal(await db.productionConsumption.count({ where: { productionOrderId: orderId } }), 2);
  assert.ok((await production.executeProductionOrder(orderId)).error);
  assert.equal((await db.batch.findUnique({ where: { id: far.id } })).quantity, 47);
});
test("الإنتاج: عند نقص مادة لا يُخصم أي شيء (كل شيء أو لا شيء)", async () => {
  const a = await db.material.create({ data: { name: "A", unit: "kg", hazardLevel: "LOW" } });
  const b = await db.material.create({ data: { name: "B", unit: "kg", hazardLevel: "LOW" } });
  const ba = await batch(a, 10, 30);
  const bb = await batch(b, 10, 30);
  const { id } = await newFormula("F-ATOM", [a, 50], [b, 50]);
  await approve(id);
  const { url } = await redirectOf(production.createProductionOrder(null, form({ formulaId: String(id), quantity: "20" })));
  await db.batch.update({ where: { id: bb.id }, data: { quantity: 1 } }); // نقص بعد إنشاء الأمر
  assert.match((await production.executeProductionOrder(Number(url.split("/").pop()))).error, /غير كافية/);
  assert.equal((await db.batch.findUnique({ where: { id: ba.id } })).quantity, 10);
});
test("الإنتاج: يُرفض أمر على خلطة غير معتمدة", async () => {
  const { id } = await newFormula("F-DRAFT", [water, 100]);
  const { result } = await redirectOf(production.createProductionOrder(null, form({ formulaId: String(id), quantity: "1" })));
  assert.match(result.error, /معتمدة/);
});

test("الشراء: الدورة كاملة مع استلام جزئي ثم كامل", async () => {
  await signInAs(keeper);
  const { url } = await redirectOf(purchases.createPurchaseOrder(null, form({ items: JSON.stringify([{ materialId: acid.id, quantity: 50 }]) })));
  const id = Number(url.split("/").pop());
  assert.match((await purchases.decidePurchaseOrder(id, true)).error, /صلاحية/); // الموظف لا يوافق
  const line = (await db.purchaseOrderItem.findFirst({ where: { purchaseOrderId: id } })).id;
  const receive = (q, days = 100) =>
    purchases.receivePurchaseOrder(id, null, form({ [`quantity_${line}`]: String(q), [`expiry_${line}`]: inDays(days).toISOString().slice(0, 10) }));
  assert.ok((await receive(20)).error); // لا استلام قبل الموافقة

  await signInAs(admin);
  assert.match((await purchases.decidePurchaseOrder(id, false, " ")).error, /سبب/);
  assert.equal((await purchases.decidePurchaseOrder(id, true)).ok, true);

  await signInAs(keeper);
  const status = async () => (await db.purchaseOrder.findUnique({ where: { id } })).status;
  assert.equal((await receive(20)).ok, true);
  assert.equal(await status(), "PARTIAL");
  assert.ok((await receive(31)).error); // أكبر من المتبقي
  assert.ok((await receive(10, -2)).error); // صلاحية منتهية
  assert.equal((await receive(30)).ok, true);
  assert.equal(await status(), "RECEIVED");
  assert.equal(await db.batch.count({ where: { purchaseOrderId: id } }), 2);
});

test("التنبيهات: منتهية، قريبة خلال 30 يوماً، وكمية منخفضة", async () => {
  const m = await db.material.create({ data: { name: "alert", unit: "kg", hazardLevel: "LOW", minStock: 100 } });
  const old = await batch(m, 1, -1);
  const d30 = await batch(m, 1, 30);
  const d31 = await batch(m, 1, 31);
  const { expired, expiringSoon, lowStock } = await getAlerts();
  assert.ok(expired.some((b) => b.id === old.id));
  assert.ok(expiringSoon.some((b) => b.id === d30.id && b.daysLeft === 30));
  assert.ok(!expiringSoon.some((b) => b.id === d31.id));
  assert.equal(lowStock.find((x) => x.id === m.id).available, 2);
});
