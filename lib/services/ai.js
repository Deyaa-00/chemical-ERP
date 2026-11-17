import { PICTOGRAMS } from "@/lib/ghs";
import { describePrecaution } from "@/lib/ghs-precautions";
import { INCOMPATIBILITY_RULES, REACTIVE_GROUPS } from "@/lib/incompatibility-rules";

// FR-20: مساعد السلامة الذكي
// الذكاء الاصطناعي هنا "يشرح" بيانات محفوظة وموثوقة (GHS من PubChem وجدول
// قواعد التعارض) بلغة عربية بسيطة، ولا يُطلب منه إضافة معلومات من عنده.

// يعمل المساعد بنموذج لغوي محلي عبر برنامج Ollama على جهاز المعمل نفسه:
// مجاني بالكامل، لا يحتاج إنترنت ولا مفتاحاً، ولا تخرج بيانات المعمل من الجهاز.
// إعدادات Ollama: عنوان الخادم المحلي واسم النموذج المنزَّل (قابلة للتغيير من ملف .env)
const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "qwen3:4b-instruct";
// النموذج المحلي يعمل على المعالج وقد يحتاج حتى دقيقة للملخّص الواحد
const OLLAMA_TIMEOUT_MS = 180000;

const SYSTEM_PROMPT = `You write safety summaries for workers in a small chemical and detergent factory.
You receive verified hazard data for one chemical. Explain it in simple Modern Standard Arabic that a worker without a chemistry background understands.

Use ONLY the data provided. Do not add hazards, numbers, or advice that the data does not support. If a section has no supporting data, say briefly that the data does not cover it.
- Hazards come from hazardStatements and pictograms.
- Storage advice must come ONLY from the "Store..." / "Keep..." precautionary statements and from incompatibleWith. Never invent storage conditions (such as temperature or sunlight) that are not stated.
- Protective equipment must come ONLY from the precautionary statements.
- Materials not to mix with come ONLY from incompatibleWith.

Use these standard Arabic terms: eye protection = نظارات واقية, face protection = واقي للوجه, protective gloves = قفازات واقية, inhalation / if inhaled = الاستنشاق, corrosive = أكّالة, well-ventilated place = مكان جيد التهوية, keep container tightly closed = إبقاء العبوة مغلقة بإحكام.

Write exactly these four sections, each as a short heading followed by 2-4 short bullet points:
## المخاطر الرئيسية
## طريقة التخزين الصحيحة
## معدات الوقاية الشخصية
## مواد يُمنع خلطها معها

Keep the whole summary under 200 words. Do not add an introduction or a closing note.`;

// مواد يمنع خلطها حسب جدول القواعد، انطلاقاً من مجموعة المادة التفاعلية
function incompatibleGroupsFor(group) {
  if (!group) return [];
  return INCOMPATIBILITY_RULES.filter((rule) => rule.groups.includes(group)).map((rule) => {
    const other = rule.groups[0] === group ? rule.groups[1] : rule.groups[0];
    return `${REACTIVE_GROUPS[other]}: ${rule.hazard}`;
  });
}

function buildMaterialData(material, ghs) {
  return JSON.stringify(
    {
      name: material.name,
      casNumber: material.casNumber,
      signalWord: ghs.signalWord,
      pictograms: ghs.pictograms.map((code) => `${code} (${PICTOGRAMS[code] ?? ""})`),
      hazardStatements: ghs.hazards.map((h) => `${h.code}: ${h.text}`),
      // نرسل نص كل عبارة وقاية الرسمي مع كودها حتى لا يخمّن النموذج معنى الكود
      precautionaryStatements: ghs.precautions.map(describePrecaution),
      reactiveGroup: REACTIVE_GROUPS[material.reactiveGroup] ?? null,
      incompatibleWith: incompatibleGroupsFor(material.reactiveGroup),
    },
    null,
    2
  );
}

export class AiServiceError extends Error {}

// تعيد نص الملخّص أو ترمي AiServiceError برسالة عربية مفهومة
export async function generateSafetySummary(material, ghs) {
  // الطلب يُرسل من الخادم فقط إلى Ollama على نفس الجهاز، ولا يمرّ عبر المتصفح
  const userMessage = `Hazard data for the chemical:\n${buildMaterialData(material, ghs)}`;

  let res;
  try {
    res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          // الوسم /no_think يطلب من نماذج Qwen3 الرد مباشرة بلا مرحلة تفكير (أسرع بكثير)
          { role: "user", content: `${userMessage}\n/no_think` },
        ],
        stream: false,
        // نطفئ وضع "التفكير" في نماذج مثل Qwen3 ليكون الرد أسرع ويحتوي الملخّص فقط
        think: false,
        // حرارة منخفضة: التزام أكبر بالبيانات وتقليل الإضافات من عند النموذج
        options: { temperature: 0.2, num_predict: 1500 },
      }),
      signal: AbortSignal.timeout(OLLAMA_TIMEOUT_MS),
    });
  } catch (error) {
    if (error?.name === "TimeoutError") {
      throw new AiServiceError("النموذج المحلي استغرق وقتاً طويلاً، حاول مرة أخرى");
    }
    throw new AiServiceError("تعذّر الاتصال بـ Ollama: تأكد أن برنامج Ollama يعمل على الجهاز");
  }

  if (res.status === 404) {
    throw new AiServiceError(`النموذج ${OLLAMA_MODEL} غير منزَّل: نفّذ ollama pull ${OLLAMA_MODEL}`);
  }
  if (!res.ok) {
    throw new AiServiceError(`خطأ من Ollama (${res.status})`);
  }

  const data = await res.json();
  // احتياط: بعض النماذج تكتب "تفكيرها" قبل الرد وتنهيه بالوسم </think>،
  // فنأخذ ما بعد آخر وسم فقط ليبقى الملخّص وحده
  let text = data.message?.content ?? "";
  const thinkEnd = text.lastIndexOf("</think>");
  if (thinkEnd !== -1) text = text.slice(thinkEnd + "</think>".length);
  text = text.trim();
  if (!text) throw new AiServiceError("لم يُرجع النموذج المحلي أي نص");
  return text;
}
