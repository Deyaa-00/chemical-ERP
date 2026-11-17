import { readGhs } from "@/lib/ghs";

// قائمة تحقق المخاطر قبل اعتماد الخلطة
// تُبنى تلقائياً من بيانات GHS المحفوظة لكل مكوّن ومن مجموعته التفاعلية، فلا تظهر
// إلا البنود التي تخص مكوّنات هذه الخلطة. يجب على المدير تأكيد كل بند قبل الاعتماد،
// ويُعاد بناء القائمة على الخادم للتحقق من أن كل البنود أُكّدت فعلاً.

// كل قاعدة: معرّف ثابت + شرط على المادة + نص البند
const RULES = [
  {
    id: "corrosive",
    applies: (m, ghs) => ghs.pictograms.includes("GHS05"),
    text: "توفّر قفازات مقاومة للمواد الكيميائية ونظارات واقية للمواد الأكّالة",
  },
  {
    id: "flammable",
    applies: (m, ghs) => ghs.pictograms.includes("GHS02"),
    text: "إبعاد مصادر اللهب والشرر عن منطقة الخلط للمواد القابلة للاشتعال",
  },
  {
    id: "toxic",
    applies: (m, ghs) =>
      ghs.pictograms.includes("GHS06") || ghs.hazards.some((h) => ["H330", "H331", "H332", "H335"].includes(h.code)),
    text: "تهوية جيدة أو شفّاط وكمامة مناسبة للمواد الضارة بالاستنشاق",
  },
  {
    id: "oxidizer",
    applies: (m, ghs) => ghs.pictograms.includes("GHS03"),
    text: "تخزين المواد المؤكسِدة وإضافتها بعيداً عن المواد العضوية والقابلة للاشتعال",
  },
  {
    id: "acid-base-dilution",
    applies: (m) => ["ACIDS_STRONG", "BASES"].includes(m.reactiveGroup),
    text: "إضافة الحمض أو القلوي إلى الماء ببطء مع التحريك (وليس الماء إليه) لتجنّب الغليان والتطاير",
  },
  {
    id: "environment",
    applies: (m, ghs) => ghs.pictograms.includes("GHS09"),
    text: "منع تصريف بقايا المواد الخطرة بيئياً في المجاري",
  },
  {
    id: "no-ghs",
    applies: (m, ghs) => !ghs.hasData,
    text: "مراجعة صحيفة بيانات السلامة (SDS) يدوياً للمواد التي لا تملك بيانات GHS في النظام",
  },
  {
    id: "unclassified",
    applies: (m) => !m.reactiveGroup,
    text: "مراجعة توافق المواد التي ليس لها مجموعة تفاعلية (لم يشملها فحص التعارض)",
  },
];

// بند ثابت يظهر في كل خلطة
const ALWAYS = {
  id: "percentages",
  text: "مراجعة نسب المكوّنات ومطابقتها للوصفة المطلوبة",
  materials: [],
};

// تعيد [{ id, text, materials: [أسماء المواد المعنية] }]
export function buildApprovalChecklist(materials) {
  const items = [];
  for (const rule of RULES) {
    const names = materials.filter((m) => rule.applies(m, readGhs(m))).map((m) => m.name);
    if (names.length > 0) items.push({ id: rule.id, text: rule.text, materials: names });
  }
  return [...items, ALWAYS];
}

// البنود غير المؤكَّدة (فارغة = كل البنود أُكّدت)
export function missingChecklistItems(materials, checkedIds) {
  const checked = new Set(checkedIds ?? []);
  return buildApprovalChecklist(materials).filter((item) => !checked.has(item.id));
}
