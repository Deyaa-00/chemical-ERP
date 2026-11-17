import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { HAZARD_LEVELS, UNITS } from "@/lib/constants";
import { REACTIVE_GROUPS } from "@/lib/incompatibility-rules";
import { readGhs } from "@/lib/ghs";
import { getAvailableQuantities } from "@/lib/services/inventory";
import { deleteMaterial, generateMaterialSummary } from "@/actions/materials";
import { PageHeader, StatusBadge, Alert, formatDate, formatNumber } from "@/components/ui";
import ExpiryBadge from "@/components/expiry-badge";
import { GhsDetails } from "@/components/ghs-display";
import ActionButton from "@/components/action-button";
import SafetySummary from "@/components/safety-summary";

// عنوان تبويب المتصفح حسب السجل المعروض
export async function generateMetadata({ params }) {
  const { id } = await params;
  const record = await db.material.findUnique({ where: { id: Number(id) }, select: { name: true } });
  return { title: record ? record.name : "مادة غير موجودة" };
}

export default async function MaterialPage({ params }) {
  const user = await requirePermission("materials.view");
  const { id } = await params;
  const material = await db.material.findUnique({
    where: { id: Number(id) },
    include: {
      batches: { include: { location: true }, orderBy: { expiryDate: "asc" } },
      formulaItems: { include: { formula: { select: { id: true, code: true, name: true } } } },
    },
  });
  if (!material) notFound();

  const ghs = readGhs(material);
  const available = (await getAvailableQuantities([material.id])).get(material.id) ?? 0;
  const unit = UNITS[material.unit];

  return (
    <>
      <PageHeader title={material.name} description={material.casNumber ? `CAS: ${material.casNumber}` : "بدون رقم CAS"}>
        {can(user.role, "materials.edit") && (
          <Link href={`/materials/${material.id}/edit`} className="btn btn-secondary">تعديل</Link>
        )}
        {can(user.role, "materials.delete") && (
          <ActionButton
            action={deleteMaterial.bind(null, material.id)}
            confirmMessage="حذف هذه المادة نهائياً؟"
            className="btn btn-danger"
          >
            حذف
          </ActionButton>
        )}
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card space-y-3 text-sm">
          <h2 className="font-semibold">البيانات الأساسية</h2>
          <Row label="الكمية المتوفرة">
            <span className={available < material.minStock ? "font-semibold text-orange-700" : ""}>
              {formatNumber(available)} {unit}
            </span>
          </Row>
          <Row label="الحد الأدنى">{formatNumber(material.minStock)} {unit}</Row>
          <Row label="درجة الخطورة"><StatusBadge map={HAZARD_LEVELS} value={material.hazardLevel} /></Row>
          <Row label="المجموعة التفاعلية">{REACTIVE_GROUPS[material.reactiveGroup] ?? "غير محددة"}</Row>
          {material.notes && <Row label="ملاحظات">{material.notes}</Row>}
          {material.formulaItems.length > 0 && (
            <Row label="تُستخدم في">
              {material.formulaItems.map((item) => (
                <Link key={item.id} href={`/formulas/${item.formula.id}`} className="block text-teal-700 hover:underline">
                  {item.formula.code} - {item.formula.name} ({item.percentage}%)
                </Link>
              ))}
            </Row>
          )}
        </div>

        <div className="card lg:col-span-2">
          <h2 className="mb-3 font-semibold">بيانات الخطورة (GHS)</h2>
          {ghs.hasData ? (
            <>
              <GhsDetails ghs={ghs} />
              <p className="mt-2 text-xs text-gray-500">تاريخ الجلب: {formatDate(ghs.fetchedAt)}</p>
            </>
          ) : (
            <Alert type="warning">
              لم تُجلب بيانات الخطورة لهذه المادة بعد. افتح «تعديل» واضغط «جلب بيانات الخطورة».
            </Alert>
          )}
        </div>
      </div>

      <SafetySummary
        summary={material.safetySummary}
        generatedAt={material.safetySummaryAt}
        canGenerate={can(user.role, "ai.generate") && ghs.hasData}
        generateAction={generateMaterialSummary.bind(null, material.id)}
      />

      <div className="card mt-4 overflow-x-auto p-0">
        <h2 className="p-4 font-semibold">الدفعات</h2>
        <table className="table">
          <thead>
            <tr>
              <th>رمز الدفعة</th>
              <th>الكمية المتبقية</th>
              <th>تاريخ الصلاحية</th>
              <th>الموقع</th>
              <th>تاريخ الاستلام</th>
            </tr>
          </thead>
          <tbody>
            {material.batches.map((batch) => (
              <tr key={batch.id}>
                <td className="font-mono text-xs" dir="ltr">{batch.code}</td>
                <td>{formatNumber(batch.quantity)} {unit}</td>
                <td><ExpiryBadge batch={batch} /></td>
                <td>{batch.location?.name ?? "—"}</td>
                <td>{formatDate(batch.receivedAt)}</td>
              </tr>
            ))}
            {material.batches.length === 0 && (
              <tr><td colSpan={5} className="py-6 text-center text-gray-500">لا توجد دفعات</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-gray-500">{label}</span>
      <span className="text-left">{children}</span>
    </div>
  );
}
