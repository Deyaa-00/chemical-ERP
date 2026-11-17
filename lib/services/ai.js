import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI, ApiError as GeminiApiError } from "@google/genai";
import { PICTOGRAMS } from "@/lib/ghs";
import { INCOMPATIBILITY_RULES, REACTIVE_GROUPS } from "@/lib/incompatibility-rules";

// FR-20: مساعد السلامة الذكي
// الذكاء الاصطناعي هنا "يشرح" بيانات محفوظة وموثوقة (GHS من PubChem وجدول
// قواعد التعارض) بلغة عربية بسيطة، ولا يُطلب منه إضافة معلومات من عنده.

// النظام يدعم ثلاثة مزوّدين:
//   - ollama: نموذج محلي على جهاز المعمل، مجاني بالكامل ولا تخرج البيانات من الجهاز
//   - gemini: Google Gemini عبر الإنترنت (له خطة مجانية)
//   - claude: Anthropic Claude عبر الإنترنت (مدفوع)
// يُحدَّد المزوّد بالمتغير AI_PROVIDER في ملف .env، وإن لم يُحدَّد يُختار حسب المفتاح الموجود.
const CLAUDE_MODEL = "claude-opus-5-5";
// نموذج Gemini الأساسي (من الخطة المجانية)، ويمكن تغييره من ملف .env
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
// إعدادات Ollama: عنوان الخادم المحلي واسم النموذج المنزَّل
const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "qwen3:4b-instruct";
// النموذج المحلي يعمل على المعالج وقد يحتاج وقتاً أطول من الخدمات السحابية
const OLLAMA_TIMEOUT_MS = 180000;

const SYSTEM_PROMPT = `You write safety summaries for workers in a small chemical and detergent factory.
You receive verified hazard data for one chemical. Explain it in simple Modern Standard Arabic that a worker without a chemistry background understands.

Use ONLY the data provided. Do not add hazards, numbers, or advice that the data does not support. If a section has no supporting data, say briefly that the data does not cover it.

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
      precautionaryStatementCodes: ghs.precautions,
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
  // المفاتيح تُقرأ من ملف .env على الخادم فقط ولا تصل للمتصفح (NFR-03)
  const userMessage = `Hazard data for the chemical:\n${buildMaterialData(material, ghs)}`;
  const provider = chooseProvider();
  if (provider === "ollama") return generateWithOllama(userMessage);
  if (provider === "gemini") return generateWithGemini(userMessage);
  if (provider === "claude") return generateWithClaude(userMessage);
  throw new AiServiceError(
    "خدمة الذكاء الاصطناعي غير مهيّأة: حدّد AI_PROVIDER في ملف .env (ollama أو gemini أو claude)"
  );
}

function chooseProvider() {
  const chosen = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (chosen) return chosen;
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.ANTHROPIC_API_KEY) return "claude";
  return null;
}

async function generateWithOllama(userMessage) {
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

// النماذج المجانية قد تكون مشغولة (خطأ 503) أو تجاوزت حدّها (429)،
// لذلك نجرّب قائمة نماذج بالترتيب وننتقل للتالي عند هذه الأخطاء.
function geminiModels() {
  const list = [GEMINI_MODEL, "gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash"];
  return [...new Set(list)];
}

async function generateWithGemini(userMessage) {
  const client = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { timeout: 45000 },
  });

  let response;
  let lastError;
  for (const model of geminiModels()) {
    try {
      response = await client.models.generateContent({
        model,
        contents: userMessage,
        config: {
          systemInstruction: SYSTEM_PROMPT,
          maxOutputTokens: 8000,
        },
      });
      break;
    } catch (error) {
      lastError = error;
      const status = error instanceof GeminiApiError ? error.status : undefined;
      if (status === 400 || status === 401 || status === 403) {
        throw new AiServiceError("مفتاح Gemini غير صالح أو غير مفعّل");
      }
      // 404 نموذج غير متاح، 429 تجاوز الحد، 5xx ضغط على الخادم، ولا status = انقطاع أو مهلة
      // في كل هذه الحالات نجرّب النموذج التالي
    }
  }

  if (!response) {
    const status = lastError instanceof GeminiApiError ? lastError.status : undefined;
    if (status === 429) throw new AiServiceError("تم تجاوز حد الاستخدام المجاني، حاول بعد قليل");
    if (status >= 500) throw new AiServiceError("خدمة الذكاء الاصطناعي مشغولة حالياً، حاول بعد قليل");
    if (status) throw new AiServiceError(`خطأ من خدمة الذكاء الاصطناعي (${status})`);
    throw new AiServiceError("تعذّر الاتصال بخدمة الذكاء الاصطناعي، تحقق من الإنترنت");
  }

  if (response.promptFeedback?.blockReason) {
    throw new AiServiceError("رفضت خدمة الذكاء الاصطناعي توليد ملخّص لهذه المادة");
  }
  const text = response.text?.trim();
  if (!text) throw new AiServiceError("لم تُرجع الخدمة أي نص");
  return text;
}

async function generateWithClaude(userMessage) {
  const client = new Anthropic();

  let response;
  try {
    response = await client.beta.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      output_config: { effort: "low" },
      // عند رفض الطلب لأسباب أمان، يعيد الخادم المحاولة على نموذج بديل تلقائياً
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userMessage }],
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      throw new AiServiceError("مفتاح خدمة الذكاء الاصطناعي غير صالح أو غير موجود");
    }
    if (error instanceof Anthropic.RateLimitError) {
      throw new AiServiceError("تم تجاوز حد الاستخدام، حاول بعد قليل");
    }
    if (error instanceof Anthropic.APIConnectionError) {
      throw new AiServiceError("تعذّر الاتصال بخدمة الذكاء الاصطناعي، تحقق من الإنترنت");
    }
    if (error instanceof Anthropic.APIError) {
      throw new AiServiceError(`خطأ من خدمة الذكاء الاصطناعي (${error.status})`);
    }
    throw new AiServiceError("تعذّر توليد الملخّص، حاول مرة أخرى");
  }

  if (response.stop_reason === "refusal") {
    throw new AiServiceError("رفضت خدمة الذكاء الاصطناعي توليد ملخّص لهذه المادة");
  }

  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();
  if (!text) throw new AiServiceError("لم تُرجع الخدمة أي نص");
  return text;
}
