// FR-06: جلب بيانات الخطورة (GHS) من PubChem
// PubChem قاعدة بيانات مجانية تابعة للمكتبة الوطنية للطب في أمريكا (NIH)
// ولا تحتاج مفتاح API. الحد المسموح: 5 طلبات في الثانية.

const BASE_URL = "https://pubchem.ncbi.nlm.nih.gov/rest";
const TIMEOUT_MS = 15000;

async function getJson(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`PubChem أعاد الحالة ${response.status}`);
  return response.json();
}

// يبحث بشكل متكرر عن قسم بعنوان معيّن داخل استجابة PubChem
function findSection(sections, heading) {
  for (const section of sections ?? []) {
    if (section.TOCHeading === heading) return section;
    const found = findSection(section.Section, heading);
    if (found) return found;
  }
  return null;
}

function strings(info) {
  return (info.Value?.StringWithMarkup ?? []).map((item) => item.String ?? "");
}

// "H314 (99.8%): Causes severe skin burns ... [Danger Skin corrosion]"
const HAZARD_PATTERN = /^(H\d{3}[A-Za-z]*(?:\+H\d{3}[A-Za-z]*)*)(?:\s*\([\d.]+%\))?:\s*(.+?)(?:\s*\[.*\])?$/;

function parseHazards(lines) {
  const hazards = [];
  for (const line of lines) {
    const match = line.match(HAZARD_PATTERN);
    if (match && !hazards.some((h) => h.code === match[1])) {
      hazards.push({ code: match[1], text: match[2].trim() });
    }
  }
  return hazards;
}

function parsePrecautions(lines) {
  const codes = new Set();
  for (const line of lines) {
    for (const code of line.match(/P\d{3}(?:\+P\d{3})*/g) ?? []) codes.add(code);
  }
  return [...codes];
}

function parsePictograms(info) {
  const markups = info.Value?.StringWithMarkup?.[0]?.Markup ?? [];
  const codes = [];
  for (const markup of markups) {
    const match = markup.URL?.match(/GHS\d{2}/);
    if (match && !codes.includes(match[0])) codes.push(match[0]);
  }
  return codes;
}

// النتيجة:
//   { status: "NOT_FOUND" }                      الرقم غير موجود في PubChem
//   { status: "NO_GHS", cid }                    المادة موجودة بلا تصنيف GHS
//   { status: "OK", cid, pictograms, signalWord, hazards, precautions, source }
export async function fetchGhsByCas(casNumber) {
  const cidData = await getJson(
    `${BASE_URL}/pug/compound/name/${encodeURIComponent(casNumber)}/cids/JSON`
  );
  const cid = cidData?.IdentifierList?.CID?.[0];
  if (!cid) return { status: "NOT_FOUND" };

  const ghsData = await getJson(
    `${BASE_URL}/pug_view/data/compound/${cid}/JSON?heading=GHS%20Classification`
  );
  const section = findSection(ghsData?.Record?.Section, "GHS Classification");
  if (!section?.Information?.length) return { status: "NO_GHS", cid };

  // PubChem يجمع تصنيفات من عدة مصادر. نأخذ مصدراً واحداً متكاملاً:
  // أول مصدر يحتوي على عبارات خطر، حتى لا نخلط بيانات مصادر مختلفة.
  const firstHazardInfo = section.Information.find((i) => i.Name === "GHS Hazard Statements");
  const reference = firstHazardInfo?.ReferenceNumber ?? section.Information[0].ReferenceNumber;
  const infos = section.Information.filter((i) => i.ReferenceNumber === reference);

  const byName = (name) => infos.find((i) => i.Name === name);
  const pictogramInfo = byName("Pictogram(s)");
  const signalInfo = byName("Signal");
  const hazardInfo = byName("GHS Hazard Statements");
  const precautionInfo = byName("Precautionary Statement Codes");

  const sourceName = ghsData.Record.Reference?.find(
    (r) => r.ReferenceNumber === reference
  )?.SourceName;

  return {
    status: "OK",
    cid,
    pictograms: pictogramInfo ? parsePictograms(pictogramInfo) : [],
    signalWord: signalInfo ? strings(signalInfo)[0] ?? null : null,
    hazards: hazardInfo ? parseHazards(strings(hazardInfo)) : [],
    precautions: precautionInfo ? parsePrecautions(strings(precautionInfo)) : [],
    source: `PubChem CID ${cid}${sourceName ? ` - ${sourceName}` : ""}`,
  };
}
