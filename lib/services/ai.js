import Anthropic from "@anthropic-ai/sdk";
import { PICTOGRAMS } from "@/lib/ghs";
import { INCOMPATIBILITY_RULES, REACTIVE_GROUPS } from "@/lib/incompatibility-rules";

// FR-20: مساعد السلامة الذكي
// الذكاء الاصطناعي هنا "يشرح" بيانات محفوظة وموثوقة (GHS من PubChem وجدول
// قواعد التعارض) بلغة عربية بسيطة، ولا يُطلب منه إضافة معلومات من عنده.

const MODEL = "claude-opus-5-5";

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
  // المفتاح يُقرأ من ملف .env على الخادم فقط ولا يصل للمتصفح (NFR-03)
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new AiServiceError("خدمة الذكاء الاصطناعي غير مهيّأة: أضف ANTHROPIC_API_KEY إلى ملف .env");
  }
  const client = new Anthropic();

  let response;
  try {
    response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "low" },
      // عند رفض الطلب لأسباب أمان، يعيد الخادم المحاولة على نموذج بديل تلقائياً
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `Hazard data for the chemical:\n${buildMaterialData(material, ghs)}`,
        },
      ],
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
