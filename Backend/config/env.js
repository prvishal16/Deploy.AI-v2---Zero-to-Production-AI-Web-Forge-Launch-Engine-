const DEFAULT_CLIENT_URL = "http://localhost:5173";

export function isProduction() {
  return process.env.NODE_ENV === "production";
}

export function getClientUrls() {
  const raw = process.env.CLIENT_URL || DEFAULT_CLIENT_URL;
  const urls = raw
    .split(",")
    .map((value) => value.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  return urls.length ? urls : [DEFAULT_CLIENT_URL];
}

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET || process.env.SECRET_KEY;
  if (!secret) {
    throw new Error("JWT_SECRET is not set");
  }
  return secret;
}

export function getCookieOptions() {
  const sameSite = (process.env.COOKIE_SAMESITE || "lax").toLowerCase();
  const allowed = ["lax", "strict", "none"];
  const normalized = allowed.includes(sameSite) ? sameSite : "lax";
  const secure =
    normalized === "none" ||
    process.env.COOKIE_SECURE === "true" ||
    (isProduction() && process.env.COOKIE_SECURE !== "false");

  return {
    httpOnly: true,
    secure,
    sameSite: normalized,
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

export function getFirebaseProjectId() {
  return process.env.FIREBASE_PROJECT_ID || "genweb-10a68";
}

export function getRazorpayConfig() {
  return {
    keyId: process.env.RAZORPAY_KEY_ID || "",
    keySecret: process.env.RAZORPAY_KEY_SECRET || "",
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
  };
}

export function assertConfig() {
  if (process.env.TEST_DB !== "1") {
    getJwtSecret();
  }
}

export function configWarnings() {
  const warnings = [];
  if (!process.env.MONGO_URI && !process.env.MONGO_URL) warnings.push("MONGO_URI is not set");
  if (!process.env.OPENROUTER_API_KEY && !process.env.GROQ_API_KEY) {
    warnings.push("Neither OPENROUTER_API_KEY nor GROQ_API_KEY is set — AI generation will fail until one is added");
  }
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    warnings.push("Razorpay test keys are not set — checkout is disabled");
  } else if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
    warnings.push("RAZORPAY_WEBHOOK_SECRET is not set — webhooks will be rejected");
  }
  return warnings;
}
