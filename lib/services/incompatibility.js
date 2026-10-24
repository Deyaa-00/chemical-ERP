import {
  INCOMPATIBILITY_RULES,
  REACTIVE_GROUPS,
  SEVERITY,
} from "@/lib/incompatibility-rules";

// FR-10: فحص التعارض الكيميائي
// القرار هنا يتخذه جدول القواعد الثابت، وليس الذكاء الاصطناعي.

function findRule(groupA, groupB) {
  return INCOMPATIBILITY_RULES.find(
    (rule) =>
      (rule.groups[0] === groupA && rule.groups[1] === groupB) ||
      (rule.groups[0] === groupB && rule.groups[1] === groupA)
  );
}

// materials: مصفوفة من { id, name, reactiveGroup }
// تعيد قائمة بكل زوج متعارض مع درجة خطره ووصفه
export function checkIncompatibility(materials) {
  const conflicts = [];

  for (let i = 0; i < materials.length; i++) {
    for (let j = i + 1; j < materials.length; j++) {
      const a = materials[i];
      const b = materials[j];
      if (!a.reactiveGroup || !b.reactiveGroup) continue;

      const rule = findRule(a.reactiveGroup, b.reactiveGroup);
      if (rule) {
        conflicts.push({
          materialA: a.name,
          materialB: b.name,
          groupA: REACTIVE_GROUPS[a.reactiveGroup],
          groupB: REACTIVE_GROUPS[b.reactiveGroup],
          severity: rule.severity,
          severityLabel: SEVERITY[rule.severity].label,
          hazard: rule.hazard,
        });
      }
    }
  }

  // الأخطر أولاً
  const rank = (conflict) => (conflict.severity === "DANGER" ? 0 : 1);
  return conflicts.sort((x, y) => rank(x) - rank(y));
}

// المواد التي لم تُحدَّد مجموعتها التفاعلية لا يمكن فحصها
export function unclassifiedMaterials(materials) {
  return materials.filter((m) => !m.reactiveGroup).map((m) => m.name);
}
