// جدول قواعد التعارض الكيميائي (FR-10)
//
// مبني على فكرة "المجموعات التفاعلية" (Reactive Groups) في قاعدة
// CAMEO Chemicals التابعة لـ NOAA: كل مادة تُصنَّف ضمن مجموعة، ولكل زوج
// من المجموعات خطر متوقَّع عند الخلط.
// هذه نسخة مبسّطة تغطي المجموعات الشائعة في معامل المنظفات، ويجب أن
// يراجعها مختص كيميائي قبل الاعتماد عليها في بيئة عمل حقيقية.

export const REACTIVE_GROUPS = {
  HYPOCHLORITES: "هيبوكلوريت (مبيّضات الكلور)",
  ACIDS_STRONG: "أحماض قوية",
  ACIDS_WEAK: "أحماض ضعيفة وعضوية",
  BASES: "قواعد وقلويات",
  OXIDIZERS: "مؤكسدات (بيروكسيدات...)",
  AMMONIA_AMINES: "أمونيا وأمينات",
  ALCOHOLS: "كحولات",
  FLAMMABLE_SOLVENTS: "مذيبات قابلة للاشتعال",
  SURFACTANTS: "مواد خافضة للتوتر السطحي",
  INERT: "ماء وأملاح خاملة",
  FRAGRANCES_DYES: "عطور وملوّنات",
};

export const SEVERITY = {
  DANGER: { label: "خطر", color: "bg-red-100 text-red-800 border-red-300" },
  WARNING: { label: "تحذير", color: "bg-orange-100 text-orange-800 border-orange-300" },
};

// كل قاعدة: مجموعتان + درجة الخطر + وصف الخطر الناتج
export const INCOMPATIBILITY_RULES = [
  {
    groups: ["HYPOCHLORITES", "ACIDS_STRONG"],
    severity: "DANGER",
    hazard: "تحرّر غاز الكلور السام",
  },
  {
    groups: ["HYPOCHLORITES", "ACIDS_WEAK"],
    severity: "DANGER",
    hazard: "تحرّر غاز الكلور السام",
  },
  {
    groups: ["HYPOCHLORITES", "AMMONIA_AMINES"],
    severity: "DANGER",
    hazard: "تكوّن غازات الكلورامين السامة",
  },
  {
    groups: ["HYPOCHLORITES", "ALCOHOLS"],
    severity: "WARNING",
    hazard: "تكوّن مركبات مكلورة سامة (مثل الكلوروفورم)",
  },
  {
    groups: ["HYPOCHLORITES", "FLAMMABLE_SOLVENTS"],
    severity: "DANGER",
    hazard: "تفاعل عنيف قد يسبب حريقاً",
  },
  {
    groups: ["HYPOCHLORITES", "OXIDIZERS"],
    severity: "WARNING",
    hazard: "تحرّر الأكسجين بشكل عنيف وارتفاع الحرارة",
  },
  {
    groups: ["ACIDS_STRONG", "BASES"],
    severity: "WARNING",
    hazard: "تفاعل تعادل عنيف يولّد حرارة عالية وتطاير رذاذ",
  },
  {
    groups: ["ACIDS_STRONG", "AMMONIA_AMINES"],
    severity: "WARNING",
    hazard: "تفاعل يولّد حرارة عالية",
  },
  {
    groups: ["OXIDIZERS", "FLAMMABLE_SOLVENTS"],
    severity: "DANGER",
    hazard: "خطر حريق أو انفجار",
  },
  {
    groups: ["OXIDIZERS", "ALCOHOLS"],
    severity: "DANGER",
    hazard: "خطر حريق",
  },
  {
    groups: ["OXIDIZERS", "AMMONIA_AMINES"],
    severity: "WARNING",
    hazard: "تفاعل مولّد للحرارة وتحلّل",
  },
  {
    groups: ["OXIDIZERS", "ACIDS_WEAK"],
    severity: "WARNING",
    hazard: "تكوّن أحماض بيروكسية أكّالة",
  },
];
