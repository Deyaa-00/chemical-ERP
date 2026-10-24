import { unstable_rethrow } from "next/navigation";
import { PermissionError } from "@/lib/auth";

// كل العمليات (Server Actions) تُرجع نتيجة بالشكل:
//   { ok: true, message }            عند النجاح
//   { error, fieldErrors }           عند الفشل
// وتعرضها النماذج للمستخدم.

export class ValidationError extends Error {
  constructor(message, fieldErrors = {}) {
    super(message);
    this.fieldErrors = fieldErrors;
  }
}

export async function runAction(fn) {
  try {
    return await fn();
  } catch (error) {
    // redirect() و notFound() ترمي أخطاء داخلية يجب تمريرها لـ Next.js
    unstable_rethrow(error);
    if (error instanceof ValidationError || error instanceof PermissionError) {
      return { error: error.message, fieldErrors: error.fieldErrors ?? {} };
    }
    console.error(error);
    return { error: "حدث خطأ غير متوقع، حاول مرة أخرى" };
  }
}

// أدوات صغيرة لقراءة قيم النماذج
export function text(formData, name) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export function number(formData, name) {
  const raw = text(formData, name);
  if (raw === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : NaN;
}
