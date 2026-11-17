// القيم المسموحة للحقول النصية في قاعدة البيانات مع أسمائها بالعربية

export const UNITS = {
  kg: "كغ",
  g: "غ",
  L: "لتر",
  mL: "مل",
};

export const HAZARD_LEVELS = {
  LOW: { label: "منخفضة", color: "bg-green-100 text-green-800" },
  MEDIUM: { label: "متوسطة", color: "bg-yellow-100 text-yellow-800" },
  HIGH: { label: "عالية", color: "bg-red-100 text-red-800" },
};

export const LOCATION_TYPES = {
  GENERAL: "رف عام",
  ACIDS: "خزانة أحماض",
  BASES: "خزانة قلويات",
  FLAMMABLES: "خزانة مواد قابلة للاشتعال",
  OXIDIZERS: "خزانة مؤكسدات",
  COLD: "تخزين مبرّد",
};

export const FORMULA_STATUS = {
  DRAFT: { label: "مسودة", color: "bg-gray-100 text-gray-700" },
  APPROVED: { label: "معتمدة", color: "bg-green-100 text-green-800" },
  ARCHIVED: { label: "مؤرشفة", color: "bg-slate-200 text-slate-600" },
};

export const PRODUCTION_STATUS = {
  NEW: { label: "جديد", color: "bg-blue-100 text-blue-800" },
  DONE: { label: "منفّذ", color: "bg-green-100 text-green-800" },
  CANCELLED: { label: "ملغى", color: "bg-gray-100 text-gray-600" },
};

export const PURCHASE_STATUS = {
  NEW: { label: "جديد", color: "bg-blue-100 text-blue-800" },
  APPROVED: { label: "موافَق عليه", color: "bg-teal-100 text-teal-800" },
  PARTIAL: { label: "مستلَم جزئياً", color: "bg-amber-100 text-amber-800" },
  REJECTED: { label: "مرفوض", color: "bg-red-100 text-red-800" },
  RECEIVED: { label: "مستلَم", color: "bg-green-100 text-green-800" },
};

// عدد الأيام قبل انتهاء الصلاحية لإصدار تنبيه (FR-13)
export const EXPIRY_WARNING_DAYS = 30;
