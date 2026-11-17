// بيانات أولية للتجربة والتطوير
// التشغيل: npx prisma db seed
// تحذير: يحذف كل البيانات الموجودة ثم يعيد إنشاءها.

import "dotenv/config";
import { randomBytes, scryptSync } from "node:crypto";
import { readFileSync } from "node:fs";
import { PrismaClient } from "../generated/prisma/client.ts";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const db = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL }),
});

// بيانات GHS المجلوبة مسبقاً من PubChem لكل رقم CAS (الملف prisma/seed-ghs.json)
// حتى تمتلئ بيانات الخطورة مباشرة دون الحاجة للإنترنت عند إعادة التعبئة
const GHS_CACHE = JSON.parse(readFileSync(new URL("./seed-ghs.json", import.meta.url), "utf8"));

function ghsFields(casNumber) {
  const ghs = casNumber ? GHS_CACHE[casNumber] : null;
  if (!ghs) return {};
  return {
    ghsPictograms: JSON.stringify(ghs.pictograms ?? []),
    ghsSignalWord: ghs.signalWord ?? null,
    ghsHazards: JSON.stringify(ghs.hazards ?? []),
    ghsPrecautions: JSON.stringify(ghs.precautions ?? []),
    ghsSource: ghs.source ?? null,
    ghsFetchedAt: new Date(),
  };
}

// نفس طريقة التشفير في lib/password.js
function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

// حسابات تجريبية لبيئة التطوير فقط
const TEST_USERS = [
  { name: "مدير النظام", username: "admin", password: "Admin@12345", role: "ADMIN" },
  { name: "موظف المخزن", username: "store", password: "Store@12345", role: "STOREKEEPER" },
];

const DAY = 24 * 60 * 60 * 1000;
const today = new Date();
const inDays = (days) => {
  const d = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) + days * DAY);
  return d;
};

async function main() {
  // الحذف بترتيب يحترم العلاقات بين الجداول
  await db.productionConsumption.deleteMany();
  await db.productionOrder.deleteMany();
  await db.purchaseOrderItem.deleteMany();
  await db.batch.deleteMany();
  await db.purchaseOrder.deleteMany();
  await db.formulaItem.deleteMany();
  await db.formula.deleteMany();
  await db.material.deleteMany();
  await db.storageLocation.deleteMany();
  await db.user.deleteMany();

  const users = {};
  for (const u of TEST_USERS) {
    users[u.username] = await db.user.create({
      data: { name: u.name, username: u.username, role: u.role, passwordHash: hashPassword(u.password) },
    });
  }

  const locationData = [
    { key: "general", name: "رف عام A", type: "GENERAL" },
    { key: "acids", name: "خزانة الأحماض", type: "ACIDS" },
    { key: "bases", name: "خزانة القلويات", type: "BASES" },
    { key: "flammables", name: "خزانة المواد القابلة للاشتعال", type: "FLAMMABLES" },
    { key: "oxidizers", name: "خزانة المؤكسدات والمبيّضات", type: "OXIDIZERS" },
  ];
  const locations = {};
  for (const { key, ...data } of locationData) {
    locations[key] = await db.storageLocation.create({ data });
  }

  const materialData = [
    { key: "naocl", name: "هيبوكلوريت الصوديوم 12%", casNumber: "7681-52-9", unit: "L", minStock: 50, hazardLevel: "HIGH", reactiveGroup: "HYPOCHLORITES" },
    { key: "hcl", name: "حمض الهيدروكلوريك 33%", casNumber: "7647-01-0", unit: "L", minStock: 20, hazardLevel: "HIGH", reactiveGroup: "ACIDS_STRONG" },
    { key: "naoh", name: "هيدروكسيد الصوديوم (صودا كاوية)", casNumber: "1310-73-2", unit: "kg", minStock: 25, hazardLevel: "HIGH", reactiveGroup: "BASES" },
    { key: "citric", name: "حمض الستريك", casNumber: "77-92-9", unit: "kg", minStock: 20, hazardLevel: "MEDIUM", reactiveGroup: "ACIDS_WEAK" },
    { key: "sles", name: "لوريل إيثر سلفات الصوديوم (SLES)", casNumber: "9004-82-4", unit: "kg", minStock: 100, hazardLevel: "MEDIUM", reactiveGroup: "SURFACTANTS" },
    { key: "ethanol", name: "الإيثانول", casNumber: "64-17-5", unit: "L", minStock: 30, hazardLevel: "HIGH", reactiveGroup: "ALCOHOLS" },
    { key: "h2o2", name: "بيروكسيد الهيدروجين 35%", casNumber: "7722-84-1", unit: "L", minStock: 20, hazardLevel: "HIGH", reactiveGroup: "OXIDIZERS" },
    { key: "ammonia", name: "الأمونيا المائية 25%", casNumber: "1336-21-6", unit: "L", minStock: 10, hazardLevel: "HIGH", reactiveGroup: "AMMONIA_AMINES" },
    { key: "nacl", name: "كلوريد الصوديوم (ملح)", casNumber: "7647-14-5", unit: "kg", minStock: 50, hazardLevel: "LOW", reactiveGroup: "INERT" },
    { key: "water", name: "ماء منزوع الأيونات", casNumber: "7732-18-5", unit: "L", minStock: 200, hazardLevel: "LOW", reactiveGroup: "INERT" },
    { key: "lemon", name: "عطر الليمون", casNumber: null, unit: "kg", minStock: 5, hazardLevel: "LOW", reactiveGroup: "FRAGRANCES_DYES" },
    // مواد إضافية شائعة في معامل المنظفات (ليصبح العدد 30 مادة لتجربة تقييم الذكاء الاصطناعي O9)
    { key: "labsa", name: "حمض الدوديسيل بنزين سلفونيك (LABSA)", casNumber: "121-65-3", unit: "kg", minStock: 50, hazardLevel: "HIGH", reactiveGroup: "ACIDS_STRONG" },
    { key: "h3po4", name: "حمض الفوسفوريك 85%", casNumber: "7664-38-2", unit: "L", minStock: 10, hazardLevel: "HIGH", reactiveGroup: "ACIDS_STRONG" },
    { key: "h2so4", name: "حمض الكبريتيك 98%", casNumber: "7664-93-9", unit: "L", minStock: 10, hazardLevel: "HIGH", reactiveGroup: "ACIDS_STRONG" },
    { key: "acetic", name: "حمض الأسيتيك (الخليك)", casNumber: "64-19-7", unit: "L", minStock: 15, hazardLevel: "HIGH", reactiveGroup: "ACIDS_WEAK" },
    { key: "oxalic", name: "حمض الأوكساليك", casNumber: "144-62-7", unit: "kg", minStock: 5, hazardLevel: "MEDIUM", reactiveGroup: "ACIDS_WEAK" },
    { key: "koh", name: "هيدروكسيد البوتاسيوم (بوتاس كاوي)", casNumber: "1310-58-3", unit: "kg", minStock: 20, hazardLevel: "HIGH", reactiveGroup: "BASES" },
    { key: "na2co3", name: "كربونات الصوديوم (صودا آش)", casNumber: "497-19-8", unit: "kg", minStock: 50, hazardLevel: "MEDIUM", reactiveGroup: "BASES" },
    { key: "silicate", name: "سيليكات الصوديوم", casNumber: "1344-09-8", unit: "kg", minStock: 30, hazardLevel: "HIGH", reactiveGroup: "BASES" },
    { key: "edta", name: "EDTA رباعي الصوديوم", casNumber: "64-02-8", unit: "kg", minStock: 10, hazardLevel: "HIGH", reactiveGroup: "BASES" },
    { key: "mea", name: "أحادي إيثانول أمين (MEA)", casNumber: "141-43-5", unit: "L", minStock: 10, hazardLevel: "HIGH", reactiveGroup: "AMMONIA_AMINES" },
    { key: "tea", name: "ثلاثي إيثانول أمين (TEA)", casNumber: "102-71-6", unit: "L", minStock: 10, hazardLevel: "MEDIUM", reactiveGroup: "AMMONIA_AMINES" },
    { key: "ipa", name: "الكحول الإيزوبروبيلي", casNumber: "67-63-0", unit: "L", minStock: 30, hazardLevel: "HIGH", reactiveGroup: "ALCOHOLS" },
    { key: "glycerin", name: "الغليسرين", casNumber: "56-81-5", unit: "L", minStock: 20, hazardLevel: "LOW", reactiveGroup: "ALCOHOLS" },
    { key: "pg", name: "بروبيلين غليكول", casNumber: "57-55-6", unit: "L", minStock: 20, hazardLevel: "LOW", reactiveGroup: "ALCOHOLS" },
    { key: "acetone", name: "الأسيتون", casNumber: "67-64-1", unit: "L", minStock: 20, hazardLevel: "HIGH", reactiveGroup: "FLAMMABLE_SOLVENTS" },
    { key: "percarb", name: "بيركربونات الصوديوم", casNumber: "15630-89-4", unit: "kg", minStock: 25, hazardLevel: "HIGH", reactiveGroup: "OXIDIZERS" },
    { key: "nadcc", name: "ثنائي كلورو أيزوسيانورات الصوديوم (أقراص الكلور)", casNumber: "2893-78-9", unit: "kg", minStock: 10, hazardLevel: "HIGH", reactiveGroup: "HYPOCHLORITES" },
    { key: "betaine", name: "لوراميدوبروبيل بيتائين (بيتائين)", casNumber: "4292-10-8", unit: "kg", minStock: 50, hazardLevel: "HIGH", reactiveGroup: "SURFACTANTS" },
    { key: "na2so4", name: "كبريتات الصوديوم", casNumber: "7757-82-6", unit: "kg", minStock: 50, hazardLevel: "LOW", reactiveGroup: "INERT" },
  ];
  const materials = {};
  for (const { key, ...data } of materialData) {
    materials[key] = await db.material.create({ data: { ...data, ...ghsFields(data.casNumber) } });
  }

  // دفعات بتواريخ صلاحية متنوعة لتجربة التنبيهات:
  // منتهية، تنتهي قريباً، سليمة، وكميات تحت الحد الأدنى
  const batchData = [
    ["naocl", 120, 200, "oxidizers"],
    ["naocl", 15, 12, "oxidizers"], // تنتهي خلال 12 يوماً
    ["hcl", 8, 300, "acids"], // كمية تحت الحد الأدنى
    ["naoh", 40, 365, "bases"],
    ["citric", 25, 400, "general"],
    ["citric", 5, -10, "general"], // منتهية الصلاحية
    ["sles", 300, 250, "general"],
    ["ethanol", 50, 500, "flammables"],
    ["h2o2", 30, 25, "oxidizers"], // تنتهي خلال 25 يوماً
    ["ammonia", 12, 180, "bases"],
    ["nacl", 100, 900, "general"],
    ["water", 1000, 365, "general"],
    ["lemon", 3, 120, "general"], // كمية تحت الحد الأدنى
    ["labsa", 120, 400, "acids"],
    ["h3po4", 25, 600, "acids"],
    ["h2so4", 20, 700, "acids"],
    ["acetic", 30, 365, "acids"],
    ["oxalic", 10, 500, "acids"],
    ["koh", 40, 365, "bases"],
    ["na2co3", 150, 700, "bases"],
    ["silicate", 60, 365, "bases"],
    ["edta", 25, 500, "bases"],
    ["mea", 20, 300, "bases"],
    ["tea", 20, 300, "bases"],
    ["ipa", 60, 600, "flammables"],
    ["glycerin", 40, 500, "general"],
    ["pg", 40, 500, "general"],
    ["acetone", 40, 600, "flammables"],
    ["percarb", 50, 200, "oxidizers"],
    ["nadcc", 20, 300, "oxidizers"],
    ["betaine", 120, 365, "general"],
    ["na2so4", 200, 900, "general"],
  ];
  const year = today.getFullYear();
  let counter = 0;
  for (const [key, quantity, days, location] of batchData) {
    counter++;
    await db.batch.create({
      data: {
        code: `B-${year}-${String(counter).padStart(4, "0")}`,
        materialId: materials[key].id,
        initialQuantity: quantity,
        quantity,
        expiryDate: inDays(days),
        receivedAt: inDays(-30),
        locationId: locations[location].id,
        createdById: users.store.id,
      },
    });
  }

  const formulaData = [
    {
      code: "F-001",
      name: "منظف أرضيات بالكلور",
      description: "منظف معقّم للأرضيات",
      status: "APPROVED",
      items: [["naocl", 30], ["naoh", 1], ["sles", 5], ["nacl", 0.5], ["water", 63.5]],
    },
    {
      code: "F-002",
      name: "سائل جلي بالليمون",
      description: "سائل لغسيل الأواني",
      status: "APPROVED",
      items: [["sles", 15], ["nacl", 2], ["citric", 0.5], ["lemon", 0.3], ["water", 82.2]],
    },
    {
      code: "F-003",
      name: "تجربة: منظف حمّامات (يحتوي تعارضاً)",
      description: "مثال لخلطة خطرة لتجربة فحص التعارض",
      status: "DRAFT",
      items: [["naocl", 20], ["hcl", 5], ["water", 75]],
    },
  ];
  for (const f of formulaData) {
    await db.formula.create({
      data: {
        code: f.code,
        name: f.name,
        description: f.description,
        status: f.status,
        createdById: users.admin.id,
        approvedById: f.status === "APPROVED" ? users.admin.id : null,
        approvedAt: f.status === "APPROVED" ? new Date() : null,
        items: {
          create: f.items.map(([key, percentage]) => ({ materialId: materials[key].id, percentage })),
        },
      },
    });
  }

  await db.purchaseOrder.create({
    data: {
      code: `PR-${year}-0001`,
      supplier: "شركة الكيماويات المتحدة",
      status: "NEW",
      createdById: users.store.id,
      items: { create: [{ materialId: materials.hcl.id, quantity: 50 }] },
    },
  });

  console.log("تم إنشاء البيانات الأولية:");
  console.log(`  ${TEST_USERS.length} مستخدمين، ${materialData.length} مادة، ${batchData.length} دفعة، ${formulaData.length} خلطات`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
