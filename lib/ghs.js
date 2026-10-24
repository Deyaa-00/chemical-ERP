// أسماء رموز الخطر (GHS Pictograms) بالعربية
export const PICTOGRAMS = {
  GHS01: "متفجّر",
  GHS02: "قابل للاشتعال",
  GHS03: "مؤكسِد",
  GHS04: "غاز مضغوط",
  GHS05: "أكّال",
  GHS06: "سام",
  GHS07: "مهيّج / ضار",
  GHS08: "خطر صحي",
  GHS09: "خطر بيئي",
};

export const SIGNAL_WORDS = {
  Danger: "خطر",
  Warning: "تحذير",
};

export function pictogramUrl(code) {
  return `https://pubchem.ncbi.nlm.nih.gov/images/ghs/${code}.svg`;
}

// بيانات GHS مخزّنة كنص JSON في قاعدة البيانات. هذه الدالة تحوّلها لكائن
export function readGhs(material) {
  const parse = (value) => {
    try {
      return value ? JSON.parse(value) : [];
    } catch {
      return [];
    }
  };
  return {
    pictograms: parse(material.ghsPictograms),
    signalWord: material.ghsSignalWord,
    hazards: parse(material.ghsHazards),
    precautions: parse(material.ghsPrecautions),
    source: material.ghsSource,
    fetchedAt: material.ghsFetchedAt,
    hasData: Boolean(material.ghsFetchedAt),
  };
}

// اقتراح درجة الخطورة من كلمة التنبيه
export function suggestHazardLevel(signalWord) {
  if (signalWord === "Danger") return "HIGH";
  if (signalWord === "Warning") return "MEDIUM";
  return "LOW";
}

// التحقق من رقم CAS: الشكل 1234567-12-1 مع رقم تحقق في النهاية
export function isValidCas(cas) {
  if (!/^\d{2,7}-\d{2}-\d$/.test(cas)) return false;
  const digits = cas.replace(/-/g, "");
  const check = Number(digits.at(-1));
  const body = digits.slice(0, -1).split("").reverse();
  const sum = body.reduce((total, digit, index) => total + Number(digit) * (index + 1), 0);
  return sum % 10 === check;
}
