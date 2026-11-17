import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { FORMULA_STATUS, UNITS } from "@/lib/constants";
import { checkIncompatibility, unclassifiedMaterials } from "@/lib/services/incompatibility";
import { getAvailableQuantities } from "@/lib/services/inventory";
import { approveFormula, deleteFormula } from "@/actions/formulas";
import { PageHeader, StatusBadge, Alert, formatDate } from "@/components/ui";
import ConflictList from "@/components/conflict-list";
import ActionButton from "@/components/action-button";
import { buildApprovalChecklist } from "@/lib/services/approval-checklist";
import ApprovePanel from "./approve-panel";
import QuantityCalculator from "./quantity-calculator";

// عنوان تبويب المتصفح حسب السجل المعروض
export async function generateMetadata({ params }) {
  const { id } = await params;
  const record = await db.formula.findUnique({ where: { id: Number(id) }, select: { code: true, name: true } });
  return { title: record ? `${record.code} - ${record.name}` : "خلطة غير موجودة" };
}

export default async function FormulaPage({ params }) {
  const user = await requirePermission("formulas.view");
  const { id } = await params;
  const formula = await db.formula.findUnique({
    where: { id: Number(id) },
    include: {
      items: { include: { material: true }, orderBy: { percentage: "desc" } },
      createdBy: { select: { name: true } },
      approvedBy: { select: { name: true } },
      conflictAckBy: { select: { name: true } },
    },
  });
  if (!formula) notFound();

  const materials = formula.items.map((item) => item.material);
  const conflicts = checkIncompatibility(materials);
  const unclassified = unclassifiedMaterials(materials);
  const available = await getAvailableQuantities(materials.map((m) => m.id));
  const canManage = can(user.role, "formulas.manage");

  return (
    <>
      <PageHeader title={formula.name} description={formula.description}>
        <StatusBadge map={FORMULA_STATUS} value={formula.status} />
        {canManage && formula.status !== "ARCHIVED" && (
          <Link href={`/formulas/${formula.id}/edit`} className="btn btn-secondary">تعديل</Link>
        )}
        {canManage && formula.status !== "ARCHIVED" && (
          <ActionButton
            action={deleteFormula.bind(null, formula.id)}
            confirmMessage="حذف هذه الخلطة؟"
            className="btn btn-danger"
          >
            حذف
          </ActionButton>
        )}
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card space-y-2 text-sm">
          <h2 className="font-semibold">معلومات الخلطة</h2>
          <p><span className="text-gray-500">الرمز: </span><span dir="ltr">{formula.code}</span></p>
          <p><span className="text-gray-500">أنشأها: </span>{formula.createdBy?.name ?? "—"}</p>
          {formula.approvedBy && (
            <p><span className="text-gray-500">اعتمدها: </span>{formula.approvedBy.name} ({formatDate(formula.approvedAt)})</p>
          )}
          {formula.conflictAcknowledged && (
            <Alert type="warning">
              اعتُمدت رغم وجود تعارض، بتأكيد من {formula.conflictAckBy?.name} بتاريخ {formatDate(formula.conflictAckAt)}
            </Alert>
          )}
        </div>

        <div className="card lg:col-span-2">
          <h2 className="mb-3 font-semibold">فحص التعارض الكيميائي</h2>
          {conflicts.length > 0 ? (
            <ConflictList conflicts={conflicts} />
          ) : (
            <Alert type="success">لم يُكتشف أي تعارض بين المكوّنات المصنّفة.</Alert>
          )}
          {unclassified.length > 0 && (
            <p className="mt-2 text-xs text-gray-500">
              مواد بلا مجموعة تفاعلية لم يشملها الفحص: {unclassified.join("، ")}
            </p>
          )}
          <p className="mt-3 text-xs text-gray-500">
            الفحص مبني على جدول قواعد ثابت مستند إلى المجموعات التفاعلية في CAMEO Chemicals.
          </p>
        </div>
      </div>

      {canManage && formula.status === "DRAFT" && (
        <div className="mt-4">
          <ApprovePanel
            approveAction={approveFormula.bind(null, formula.id)}
            hasConflicts={conflicts.length > 0}
            checklist={buildApprovalChecklist(materials)}
          />
        </div>
      )}

      <h2 className="mb-2 mt-6 font-semibold">المكوّنات وحساب الكميات</h2>
      <QuantityCalculator
        items={formula.items.map((item) => ({
          id: item.id,
          name: item.material.name,
          percentage: item.percentage,
          unit: UNITS[item.material.unit],
          available: available.get(item.materialId) ?? 0,
        }))}
      />
    </>
  );
}
