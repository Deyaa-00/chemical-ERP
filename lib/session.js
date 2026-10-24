import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// جلسة الدخول تُحفظ في كوكي موقّعة رقمياً (HMAC) حتى لا يستطيع
// المستخدم تعديلها. الكوكي تحمل رقم المستخدم وتاريخ انتهاء الجلسة فقط.

const COOKIE_NAME = "session";
const SESSION_DAYS = 7;

function getSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("يجب ضبط SESSION_SECRET في ملف .env بطول 32 حرفاً على الأقل");
  }
  return secret;
}

function sign(data) {
  return createHmac("sha256", getSecret()).update(data).digest("base64url");
}

function encode(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data)}`;
}

function decode(token) {
  const [data, signature] = token.split(".");
  if (!data || !signature) return null;

  const expected = Buffer.from(sign(data));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }

  const payload = JSON.parse(Buffer.from(data, "base64url").toString());
  if (!payload.exp || payload.exp < Date.now()) return null;
  return payload;
}

export async function createSession(userId) {
  const expiresAt = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, encode({ userId, exp: expiresAt }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export async function readSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    return decode(token);
  } catch {
    return null;
  }
}

export async function deleteSession() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export const SESSION_COOKIE_NAME = COOKIE_NAME;
