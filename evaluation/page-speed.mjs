// قياس زمن تحميل الصفحات (الهدف O12: أقل من 3 ثوانٍ) بمتصفح Edge حقيقي.
// كل صفحة تُحمَّل 5 مرات بعد تعطيل ذاكرة المتصفح المؤقتة، ويُسجَّل الوسيط والأعلى.
// التشغيل: node evaluation/page-speed.mjs http://localhost:3100 [مجلد لحفظ صور الشاشات]
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const [base, shotDir] = process.argv.slice(2);
const RUNS = 5;
const PORT = 9333;
const PAGES = {
  "/": "لوحة التحكم", "/materials": "قائمة المواد", "/materials/12": "تفاصيل مادة",
  "/formulas": "قائمة الخلطات", "/formulas/7": "تفاصيل خلطة", "/inventory": "المخزون",
  "/production": "الإنتاج", "/production/2": "تفاصيل أمر إنتاج", "/purchases": "الشراء", "/users": "المستخدمون",
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const edge = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", [
  "--headless=new", `--remote-debugging-port=${PORT}`, "--no-first-run", "--hide-scrollbars", "--window-size=1280,900",
  `--user-data-dir=${mkdtempSync(path.join(tmpdir(), "erp-speed-"))}`, "about:blank",
]);
try {
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200);
    target = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === "page")).catch(() => null);
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const waiting = new Map();
  let onLoad = () => {};
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { waiting.get(m.id)(m.result); waiting.delete(m.id); }
    else if (m.method === "Page.loadEventFired") onLoad();
  };
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;
  const goto = async (url) => {
    const loaded = new Promise((r) => (onLoad = r));
    await send("Page.navigate", { url: base + url });
    await loaded;
    await sleep(50);
  };

  await send("Page.enable");
  await send("Network.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1.5, mobile: false });
  await goto("/login");
  await sleep(500);
  // حساب المدير التجريبي من prisma/seed.mjs
  await evaluate(`(() => {
    const set = (n, v) => { const el = document.querySelector('[name=' + n + ']'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    set('username', 'admin'); set('password', ${JSON.stringify(process.env.ADMIN_PASSWORD)});
    document.querySelector('form').requestSubmit();
  })()`);
  await sleep(2500);
  if ((await evaluate("location.pathname")) !== "/") throw new Error("فشل تسجيل الدخول");

  await send("Network.setCacheDisabled", { cacheDisabled: true });
  const results = [];
  for (const [url, name] of Object.entries(PAGES)) {
    const times = [];
    for (let i = 0; i < RUNS; i++) {
      await goto(url);
      const t = await evaluate(`(() => { const n = performance.getEntriesByType('navigation')[0]; return { path: location.pathname, status: n.responseStatus, ms: n.loadEventEnd }; })()`);
      if (t.path !== url || t.status !== 200) throw new Error(`${url}: ${JSON.stringify(t)}`);
      times.push(Math.round(t.ms));
    }
    const sorted = [...times].sort((a, b) => a - b);
    results.push({ url, name, median: sorted[2], max: sorted.at(-1), times });
    console.log(url, times.join(" "));
    if (shotDir) {
      mkdirSync(shotDir, { recursive: true });
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(path.join(shotDir, `s${url.replaceAll("/", "_")}.png`), Buffer.from(data, "base64"));
    }
  }
  writeFileSync("evaluation/page-speed.json", JSON.stringify(results, null, 2));
} finally {
  edge.kill();
}
