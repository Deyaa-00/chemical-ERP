// تجربة تقييم مساعد السلامة (الهدف O9): يولّد ملخّصاً لكل مادة ويسجّل زمن التوليد.
// يستعمل نفس الدالة التي يستعملها النظام، ولا يكتب شيئاً في قاعدة البيانات.
// التشغيل: node --import ./tests/alias-hooks.mjs evaluation/generate.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import Database from "better-sqlite3";

const { generateSafetySummary } = await import("@/lib/services/ai");
const { readGhs } = await import("@/lib/ghs");

const OUT = "evaluation/summaries.json";
const results = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : [];
const done = new Set(results.map((r) => r.id));

const db = new Database("dev.db", { readonly: true });
// المواد الثلاثون الأساسية (من seed.mjs)
const materials = db.prepare("SELECT * FROM Material WHERE id BETWEEN 12 AND 41 ORDER BY id").all();

for (const m of materials) {
  if (done.has(m.id)) continue;
  const ghs = readGhs(m);
  const base = { id: m.id, name: m.name, cas: m.casNumber, group: m.reactiveGroup };
  if (!ghs.hasData) {
    results.push({ ...base, skipped: "no-ghs" });
  } else {
    const start = Date.now();
    try {
      const summary = await generateSafetySummary(m, ghs);
      results.push({ ...base, seconds: (Date.now() - start) / 1000, summary });
    } catch (e) {
      results.push({ ...base, seconds: (Date.now() - start) / 1000, error: e.message });
    }
  }
  writeFileSync(OUT, JSON.stringify(results, null, 2));
  console.log(m.id, m.name, results.at(-1).seconds ?? "skipped", results.at(-1).error ?? "");
}
