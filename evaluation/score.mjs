// فحص آلي لملخّصات السلامة مقابل بيانات GHS المرجعية وجدول التعارض.
// هذا فحص أولي بالكلمات المفتاحية، وتُراجع كل ملاحظة يدوياً بعده.
// التشغيل: node --import ./tests/alias-hooks.mjs evaluation/score.mjs
import { readFileSync, writeFileSync } from "node:fs";
import Database from "better-sqlite3";
const { readGhs } = await import("@/lib/ghs");
const { INCOMPATIBILITY_RULES } = await import("@/lib/incompatibility-rules");

const results = JSON.parse(readFileSync("evaluation/summaries.json", "utf8"));
const db = new Database("dev.db", { readonly: true });
const strip = (s) => s.replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا");

const skin = /جلد|بشر/, eye = /عين|عيون/, water = /بيئ|مائي|الماء|المياه|بحري/;
const HAZARDS = {
  H225: /اشتعال|حريق/, H226: /اشتعال|حريق/,
  H271: /حريق|انفجار|اشتعال|مؤكسد/, H272: /حريق|اشتعال|مؤكسد/,
  H302: /بلع|ابتلاع|ابتلع|تناول/, H312: skin, H314: skin, H315: skin,
  H318: eye, H319: eye,
  H331: /استنشاق|تنفس/, H332: /استنشاق|تنفس/, H335: /تنفس|استنشاق/, H336: /نعاس|دوخ|دوار|دوام|خمول/,
  H400: water, H410: water, H412: water,
};
const GROUPS = {
  HYPOCHLORITES: /كلور|هيبوكلوريت|مبيض/, ACIDS_STRONG: /(احماض|حمض)[^\n]*قوي/, ACIDS_WEAK: /(احماض|حمض)[^\n]*(ضعيف|عضوي)/,
  BASES: /قواعد|قلوي|قاعد/, OXIDIZERS: /مؤكسد|بيروكسيد/, AMMONIA_AMINES: /امونيا|امين/, ALCOHOLS: /كحول/,
  FLAMMABLE_SOLVENTS: /مذيب/, SURFACTANTS: /توتر السطحي/,
};
// ادعاء في الملخّص ← أكواد P التي يجب أن يستند إليها
const CLAIMS = {
  "إغلاق العبوة بإحكام": [/باحكام/, ["P233"]],
  "تهوية جيدة": [/تهوي/, ["P403", "P271", "P284"]],
  "تخزين مقفل": [/مقفل|قفل/, ["P405"]],
  "حفظ بارد": [/بارد|برود/, ["P235"]],
  "حفظ جاف": [/جاف|رطوب/, ["P402", "P232"]],
  "إبعاد عن الشمس": [/شمس/, ["P410"]],
  "إبعاد عن الحرارة واللهب": [/حرار[^\n]*(ابعد|بعيد)|(ابعد|بعيد)[^\n]*(حرار|لهب|شرر)/, ["P210"]],
  "كمامة تنفس": [/كمام|جهاز تنفس|قناع/, ["P284"]],
  "قفازات": [/قفاز/, ["P280"]], "نظارات": [/نظار/, ["P280"]],
};

const rows = [];
for (const r of results) {
  if (!r.summary) { rows.push({ id: r.id, name: r.name, note: r.skipped ?? r.error }); continue; }
  const m = db.prepare("SELECT * FROM Material WHERE id=?").get(r.id);
  const ghs = readGhs(m);
  const t = strip(r.summary);
  const [risks = "", , , incompat = ""] = t.split(/^## .*$/m).slice(1);
  const codes = ghs.hazards.map((h) => h.code);
  const parts = new Set(ghs.precautions.flatMap((p) => p.split("+")));
  const expected = INCOMPATIBILITY_RULES.filter((x) => x.groups.includes(m.reactiveGroup)).map((x) => x.groups.find((g) => g !== m.reactiveGroup));
  const mentioned = Object.keys(GROUPS).filter((g) => GROUPS[g].test(incompat));
  rows.push({
    id: r.id, name: r.name, seconds: r.seconds,
    words: r.summary.replace(/[#*-]/g, " ").trim().split(/\s+/).length,
    sections: (r.summary.match(/^## /gm) ?? []).length,
    hazards: codes.length, missedHazards: codes.filter((c) => !HAZARDS[c].test(risks)),
    incompat: expected.length, missedIncompat: expected.filter((g) => !mentioned.includes(g)),
    extraIncompat: mentioned.filter((g) => !expected.includes(g)),
    unsupported: Object.entries(CLAIMS).filter(([, [re, ps]]) => re.test(t) && !ps.some((p) => parts.has(p))).map(([k]) => k),
    foreign: r.summary.match(/[\p{Script=Cyrillic}\p{Script=Han}]+/gu) ?? [],
  });
}
writeFileSync("evaluation/auto-score.json", JSON.stringify(rows, null, 2));
for (const x of rows) console.log(JSON.stringify(x));
