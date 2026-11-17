// مصفوفة الصلاحيات (FR-03)
// لإضافة دور جديد لاحقاً (مثل عامل الخلط في الفصل الثاني) يكفي إضافته
// إلى ROLES ثم إلى مصفوفات الصلاحيات المناسبة أدناه.

export const ROLES = {
  ADMIN: "ADMIN",
  STOREKEEPER: "STOREKEEPER",
};

export const ROLE_LABELS = {
  ADMIN: "مدير",
  STOREKEEPER: "موظف مخزن",
};

const ALL = [ROLES.ADMIN, ROLES.STOREKEEPER];
const ADMIN_ONLY = [ROLES.ADMIN];

const PERMISSIONS = {
  "dashboard.view": ALL,

  "users.manage": ADMIN_ONLY,

  "materials.view": ALL,
  "materials.edit": ALL,
  "materials.delete": ADMIN_ONLY,
  "ghs.fetch": ALL,
  "ai.generate": ALL,

  "locations.view": ALL,
  "locations.manage": ADMIN_ONLY,

  "formulas.view": ALL,
  "formulas.manage": ADMIN_ONLY,

  "inventory.view": ALL,
  "batches.create": ALL,
  "batches.edit": ADMIN_ONLY, // تعديل الكمية/الصلاحية/الموقع (جرد وتصحيح أخطاء)
  "batches.delete": ADMIN_ONLY,

  "production.view": ALL,
  "production.create": ADMIN_ONLY,
  "production.execute": ALL,

  "purchases.view": ALL,
  "purchases.create": ALL,
  "purchases.approve": ADMIN_ONLY,
  "purchases.receive": ALL,
};

export function can(role, permission) {
  const allowed = PERMISSIONS[permission];
  if (!allowed) {
    throw new Error(`صلاحية غير معرّفة: ${permission}`);
  }
  return allowed.includes(role);
}
