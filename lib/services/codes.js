// توليد الرموز الفريدة بالشكل PREFIX-YYYY-NNNN
// مثل: B-2026-0001 للدفعات، PO-2026-0001 لأوامر الإنتاج، PR-2026-0001 للشراء

export async function nextCode(model, prefix, tx) {
  const year = new Date().getFullYear();
  const start = `${prefix}-${year}-`;
  const last = await tx[model].findFirst({
    where: { code: { startsWith: start } },
    orderBy: { code: "desc" },
    select: { code: true },
  });
  const lastNumber = last ? Number(last.code.slice(start.length)) : 0;
  return `${start}${String(lastNumber + 1).padStart(4, "0")}`;
}
