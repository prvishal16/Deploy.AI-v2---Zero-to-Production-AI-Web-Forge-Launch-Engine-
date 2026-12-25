import { dbGet, dbGetAll, dbGetByIndex, dbPut, dbDelete } from "./localDb.js";
import { ServiceError } from "./errors.js";
import { generateSite, applyEdit, listSampleTemplates, getSampleTemplate } from "./sampleGenerator.js";
import { encodeShare, ShareError } from "./share.js";
import { PLANS, CREDIT_COSTS, TEST_ACCOUNT_LIMITS, getPlan } from "../config/plan.js";

const PUBLIC_PLANS = PLANS.map((plan) => ({
  id: plan.id,
  name: plan.name,
  price: plan.price,
  currency: plan.currency,
  credits: plan.credits,
  sampleLimit: plan.sampleLimit,
  summary: plan.summary,
  features: plan.features,
}));

const SESSION_KEY = "deployai.browser.session";
const PBKDF2_ITERATIONS = 120000;
const AI_USAGE_STORE = "aiUsage";
const FREE_SAMPLES = import.meta.glob("../data/samples/free/*.html", { query: "?raw", import: "default" });
const PRO_SAMPLES = import.meta.glob("../data/samples/pro/*.html", { query: "?raw", import: "default" });
const SEED_META_KEY = "testAccountsSeeded_v2";

const SEED_PROMPTS = [
  { prompt: "A landing page for Brewhaus Coffee, a neighbourhood coffee roastery with the menu, opening hours and a contact form", title: "Brewhaus Coffee" },
  { prompt: "A one-page site for Sundial Yoga, a weekend yoga studio with a class schedule and pricing", title: "Sundial Yoga" },
];

const TEST_ACCOUNTS = [
  { email: "free@deploy.ai", password: "DemoFree@123", name: "Free Demo", plan: "free", credit: getPlan("free").credits },
  { email: "pro@deploy.ai", password: "DemoPro@123", name: "Pro Demo", plan: "pro", credit: getPlan("pro").credits },
];

function uid() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16))).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function now() {
  return new Date().toISOString();
}

function base64UrlEncode(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(text) {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const derived = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const raw = await crypto.subtle.sign("HMAC", derived, new Uint8Array(0));
  return `pbkdf2$${PBKDF2_ITERATIONS}$${base64UrlEncode(salt)}$${base64UrlEncode(new Uint8Array(raw))}`;
}

async function verifyPassword(password, stored) {
  const [, iterationsText, saltB64, hashB64] = String(stored).split("$");
  const salt = base64UrlDecode(saltB64);
  const expected = base64UrlDecode(hashB64);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const derived = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: Number(iterationsText), hash: "SHA-256" },
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const actual = new Uint8Array(await crypto.subtle.sign("HMAC", derived, new Uint8Array(0)));
  if (actual.byteLength !== expected.byteLength) return false;
  let diff = 0;
  for (let i = 0; i < actual.byteLength; i += 1) diff |= actual[i] ^ expected[i];
  return diff === 0;
}

function sleepMs(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", abort, { once: true });
  });
}

function streamText(text, { signal, onEvent, statusMessage }) {
  const chunks = [];
  for (let i = 0; i < text.length; i += 700) chunks.push(text.slice(i, i + 700));
  return (async () => {
    onEvent("status", { message: statusMessage });
    for (const chunk of chunks) {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      await sleepMs(10, signal);
      onEvent("delta", { text: chunk });
    }
  })();
}

function publicUser(user) {
  if (!user) return null;
  return {
    _id: String(user._id),
    name: user.name,
    email: user.email,
    avatar: user.avatar || "",
    credit: user.credit ?? 0,
    plan: user.plan || "free",
    isTestAccount: Boolean(user.isTestAccount),
    createdAt: user.createdAt,
  };
}

function publicOrder(order) {
  return {
    id: String(order.id),
    plan: order.plan,
    amount: order.amount,
    currency: order.currency,
    credits: order.credits,
    status: order.status,
    credited: Boolean(order.credited),
    createdAt: order.createdAt,
    paidAt: order.paidAt,
    razorpayOrderId: order.razorpayOrderId,
    razorpayPaymentId: order.razorpayPaymentId || null,
    receiptNo: order.receiptNo || receiptNumberFor(order),
    billing: order.billing || null,
    paymentMethod: order.paymentMethod || null,
  };
}

function receiptNumberFor(order) {
  const stamp = String(order.createdAt || now()).slice(0, 10).replace(/-/g, "");
  const suffix = String(order.id || uid()).replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase();
  return `DPL-${stamp}-${suffix}`;
}

function websiteToClient(site) {
  return {
    _id: String(site._id),
    title: site.title,
    slug: site.slug || null,
    deployed: Boolean(site.deployed),
    deployUrl: site.deployUrl || null,
    seeded: Boolean(site.seeded),
    allowRemix: Boolean(site.allowRemix),
    publishedAt: site.publishedAt || null,
    createdAt: site.createdAt,
    updatedAt: site.updatedAt,
    latestcode: site.latestcode,
    conversation: (site.converasation || []).map((message) => ({
      role: message.role,
      content: message.content,
      createdAt: message.createdAt,
    })),
    versions: (site.versions || []).map((version) => ({
      _id: String(version._id),
      note: version.note || "",
      createdAt: version.createdAt,
      size: (version.code || "").length,
    })),
  };
}

async function currentUser() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
  const user = await dbGet("users", parsed.userId);
  if (!user) {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
  return user;
}

async function requireUser() {
  const user = await currentUser();
  if (!user) throw new ServiceError("Sign in to continue.", { status: 401, code: "UNAUTHENTICATED" });
  return user;
}

async function setSession(user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: user._id }));
  return publicUser(user);
}

async function adjustCredit(userId, delta) {
  const user = await dbGet("users", userId);
  if (!user) return null;
  user.credit = Math.max(0, (user.credit ?? 0) + delta);
  await dbPut("users", user);
  return user.credit;
}

async function enforceTestDailyLimit(user) {
  if (!user.isTestAccount) return;
  const day = now().slice(0, 10);
  const id = `${user._id}|${day}`;
  let record = await dbGet(AI_USAGE_STORE, id);
  if (!record) {
    record = { id, user: user._id, day, count: 0 };
    await dbPut(AI_USAGE_STORE, record);
  }
  record.count += 1;
  await dbPut(AI_USAGE_STORE, record);
  if (record.count > TEST_ACCOUNT_LIMITS.perAccountPerDay) {
    throw new ServiceError(
      `This test account has reached its daily AI limit (${TEST_ACCOUNT_LIMITS.perAccountPerDay} requests). Try again tomorrow.`,
      { status: 429, code: "TEST_DAILY_LIMIT" },
    );
  }
}

async function ensureTestAccounts() {
  const seeded = await dbGet("meta", SEED_META_KEY);
  if (seeded && seeded.value === true) return;

  for (const account of TEST_ACCOUNTS) {
    const existing = await dbGetByIndex("users", "email", account.email);
    const user = existing
      ? existing
      : {
          _id: uid(),
          name: account.name,
          email: account.email,
          passwordHash: await hashPassword(account.password),
          avatar: "",
          credit: account.credit,
          plan: account.plan,
          isTestAccount: true,
          createdAt: now(),
        };
    if (!existing) await dbPut("users", user);

    await seedSamplesForUser(user);
  }
  await dbPut("meta", { key: SEED_META_KEY, value: true });
}

async function seedSamplesForUser(user) {
  const mine = (await dbGetAll("sites")).filter((site) => site.user === user._id && site.seeded);
  const files = user.email === "pro@deploy.ai" ? PRO_SAMPLES : user.email === "free@deploy.ai" ? FREE_SAMPLES : null;
  const seeds = files
    ? await Promise.all(Object.entries(files).map(async ([path, load]) => {
        const code = await load();
        return { title: code.match(/<title>(.*?)<\/title>/)?.[1]?.split(/ [—|-] /)[0] || path, prompt: "Premium sample project", code };
      }))
    : SEED_PROMPTS;
  if (mine.length === seeds.length) return;
  for (const site of mine) await dbDelete("sites", site._id);
  for (const seed of seeds) {
    let generated;
    try {
      generated = seed.code ? { code: seed.code } : generateSite({ prompt: seed.prompt, style: undefined });
    } catch {
      continue;
    }
    await dbPut("sites", {
      _id: uid(),
      user: user._id,
      title: seed.title,
      latestcode: generated.code,
      slug: `seed-${uid().slice(0, 8)}`,
      seeded: true,
      deployed: false,
      deployUrl: null,
      publishedAt: null,
      createdAt: now(),
      updatedAt: now(),
      conversation: [
        { role: "user", content: seed.prompt },
        { role: "ai", content: "Generated your website." },
      ],
      versions: [{ _id: uid(), code: generated.code, note: "Seeded sample", createdAt: now() }],
      allowRemix: false,
    });
  }
}

function pushVersion(site, code, note) {
  site.versions.push({ _id: uid(), code, note: String(note || "").slice(0, 160), createdAt: now() });
  const overflow = site.versions.length - 20;
  if (overflow > 0) site.versions.splice(0, overflow);
}

function recordManualVersion(site, code) {
  const last = site.versions[site.versions.length - 1];
  if (last && last.note === "Manual edit") {
    last.code = code;
    last.createdAt = now();
  } else {
    pushVersion(site, code, "Manual edit");
  }
}

function validatePrompt(prompt) {
  const clean = String(prompt || "").replace(/\r\n/g, "\n").trim();
  if (clean.length === 0) throw new ServiceError("Tell us what website you want to build.", { status: 400, code: "PROMPT_REQUIRED" });
  if (clean.length < 4) throw new ServiceError("Tell us a little more about the website you want (at least a few words).", { status: 400, code: "PROMPT_TOO_SHORT" });
  if (clean.length > 2000) throw new ServiceError("Your prompt is too long. Keep it under 2000 characters.", { status: 400, code: "PROMPT_TOO_LONG" });
  return clean;
}

function validateSitePatch(patch) {
  const title = patch && patch.title !== undefined ? String(patch.title).trim() : undefined;
  const code = patch && patch.code !== undefined ? String(patch.code) : undefined;
  if (title === undefined && code === undefined) throw new ServiceError("Nothing to save.", { status: 400, code: "NOTHING_TO_SAVE" });
  if (title !== undefined && (!title || title.length > 80)) throw new ServiceError("Title cannot be empty and must be 80 characters or fewer.", { status: 400, code: "INVALID_TITLE" });
  if (code !== undefined && (!code || code.length > 500000)) throw new ServiceError("Code cannot be empty and must be 500,000 characters or fewer.", { status: 400, code: "INVALID_CODE" });
  return { title, code };
}

async function findOwnedSite(id, userId) {
  const site = await dbGet("sites", id);
  if (!site || site.user !== userId) {
    throw new ServiceError("Website not found.", { status: 404, code: "NOT_FOUND" });
  }
  return site;
}

const localServices = {
  mode: "browser",
  auth: {
    login: async ({ email, password }) => {
      await ensureTestAccounts();
      const normalized = String(email || "").trim().toLowerCase();
      const user = await dbGetByIndex("users", "email", normalized);
      if (!user || !user.passwordHash || !(await verifyPassword(String(password || ""), user.passwordHash))) {
        throw new ServiceError("Incorrect email or password.", { status: 401, code: "INVALID_CREDENTIALS" });
      }
      return { message: "Signed in.", success: true, user: await setSession(user) };
    },
    register: async ({ name, email, password }) => {
      await ensureTestAccounts();
      const normalized = String(email || "").trim().toLowerCase();
      const nameValue = String(name || "").trim() || normalized.split("@")[0] || "Builder";
      const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRe.test(normalized) || normalized.length > 254) throw new ServiceError("Enter a valid email address.", { status: 400, code: "INVALID_EMAIL" });
      if (!password || password.length < 8) throw new ServiceError("Password must be at least 8 characters.", { status: 400, code: "WEAK_PASSWORD" });
      if (password.length > 200) throw new ServiceError("Password is too long.", { status: 400, code: "PASSWORD_TOO_LONG" });
      if (nameValue.length > 80) throw new ServiceError("Name must be 80 characters or fewer.", { status: 400, code: "NAME_TOO_LONG" });
      const existing = await dbGetByIndex("users", "email", normalized);
      if (existing) throw new ServiceError("An account with this email already exists. Sign in instead.", { status: 409, code: "EMAIL_TAKEN" });
      const user = {
        _id: uid(),
        name: nameValue,
        email: normalized,
        passwordHash: await hashPassword(password),
        avatar: "",
        credit: getPlan("free").credits,
        plan: "free",
        isTestAccount: false,
        createdAt: now(),
      };
      await dbPut("users", user);
      await seedSamplesForUser(user);
      return { message: "Account created.", success: true, user: await setSession(user) };
    },
    google: async ({ email, name, avatar } = {}) => {
      await ensureTestAccounts();
      const normalized = String(email || "").trim().toLowerCase();
      const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRe.test(normalized) || normalized.length > 254) {
        throw new ServiceError("Enter a valid Google email address.", { status: 400, code: "INVALID_EMAIL" });
      }
      const nameValue = (String(name || "").trim() || normalized.split("@")[0] || "Builder").slice(0, 80);
      let user = await dbGetByIndex("users", "email", normalized);
      if (!user) {
        user = {
          _id: uid(),
          name: nameValue,
          email: normalized,
          passwordHash: null,
          avatar: avatar || "",
          credit: getPlan("free").credits,
          plan: "free",
          isTestAccount: false,
          provider: "google",
          createdAt: now(),
        };
        await dbPut("users", user);
        await seedSamplesForUser(user);
      } else if (!user.avatar && avatar) {
        user.avatar = avatar;
        await dbPut("users", user);
      }
      return { message: "Signed in with Google.", success: true, user: await setSession(user) };
    },
    me: async () => {
      const user = await currentUser();
      if (!user) throw new ServiceError("Sign in to continue.", { status: 401, code: "UNAUTHENTICATED" });
      return { user: publicUser(user) };
    },
    logout: async () => {
      localStorage.removeItem(SESSION_KEY);
      return { message: "Signed out.", success: true };
    },
  },
  sites: {
    list: async () => {
      const user = await requireUser();
      const sites = (await dbGetAll("sites")).filter((site) => site.user === user._id);
      sites.sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
      return { success: true, websites: sites.map(websiteToClient) };
    },
    get: async (id) => {
      const user = await requireUser();
      const site = await findOwnedSite(id, user._id);
      return { success: true, website: websiteToClient(site) };
    },
    update: async (id, patch) => {
      const user = await requireUser();
      const site = await findOwnedSite(id, user._id);
      if (site.seeded) throw new ServiceError("This is a read-only sample project.", { status: 403, code: "READ_ONLY" });
      const { title, code } = validateSitePatch(patch);
      if (title !== undefined) site.title = title;
      if (code !== undefined) {
        if (site.latestcode === code && title === undefined) throw new ServiceError("Nothing to save.", { status: 400, code: "NOTHING_TO_SAVE" });
        site.latestcode = code;
        recordManualVersion(site, code);
      }
      site.updatedAt = now();
      await dbPut("sites", site);
      return { success: true, savedAt: site.updatedAt, website: websiteToClient(site) };
    },
    remove: async (id) => {
      const user = await requireUser();
      const site = await findOwnedSite(id, user._id);
      if (site.seeded) throw new ServiceError("Seeded sample projects cannot be deleted.", { status: 403, code: "READ_ONLY" });
      await dbDelete("sites", id);
      return { success: true, message: "Website deleted." };
    },
    duplicate: async (id) => {
      const user = await requireUser();
      const site = await findOwnedSite(id, user._id);
      const title = `${site.title} (copy)`.slice(0, 80);
      const copy = {
        _id: uid(),
        user: user._id,
        title,
        latestcode: site.latestcode,
        slug: `copy-${uid().slice(0, 8)}`,
        seeded: false,
        deployed: false,
        deployUrl: null,
        publishedAt: null,
        createdAt: now(),
        updatedAt: now(),
        conversation: [],
        versions: [{ _id: uid(), code: site.latestcode, note: "Duplicated", createdAt: now() }],
        allowRemix: site.allowRemix,
      };
      await dbPut("sites", copy);
      return { success: true, website: websiteToClient(copy) };
    },
    deploy: async (id) => {
      const user = await requireUser();
      const site = await findOwnedSite(id, user._id);
      if (site.seeded) throw new ServiceError("Seeded sample projects cannot be published.", { status: 403, code: "READ_ONLY" });
      if (!site.slug) site.slug = `site-${uid().slice(0, 8)}`;
      let shareUrl;
      try {
        shareUrl = await encodeShare(site.latestcode);
      } catch (error) {
        if (error instanceof ShareError) throw new ServiceError(error.message, { status: 413, code: "PAGE_TOO_LARGE" });
        throw error;
      }
      site.deployed = true;
      site.publishedAt = now();
      site.deployUrl = `${window.location.origin}/p#v1.${shareUrl}`;
      await dbPut("sites", site);
      return { success: true, deployed: true, url: site.deployUrl, slug: site.slug, publishedAt: site.publishedAt };
    },
    unpublish: async (id) => {
      const user = await requireUser();
      const site = await findOwnedSite(id, user._id);
      site.deployed = false;
      await dbPut("sites", site);
      return {
        success: true,
        deployed: false,
        slug: site.slug || null,
        message: "Link turned off. Publish again whenever you are ready.",
      };
    },
    versions: async (id) => {
      const user = await requireUser();
      const site = await findOwnedSite(id, user._id);
      return { success: true, versions: [...site.versions].reverse().map((version) => ({ _id: String(version._id), note: version.note || "", createdAt: version.createdAt, size: (version.code || "").length })) };
    },
    version: async (id, versionId) => {
      const user = await requireUser();
      const site = await findOwnedSite(id, user._id);
      const version = site.versions.find((item) => String(item._id) === String(versionId));
      if (!version) throw new ServiceError("Version not found.", { status: 404, code: "NOT_FOUND" });
      return { success: true, version: { _id: String(version._id), note: version.note || "", createdAt: version.createdAt, code: version.code } };
    },
    restore: async (id, { versionId }) => {
      const user = await requireUser();
      const site = await findOwnedSite(id, user._id);
      if (site.seeded) throw new ServiceError("This is a read-only sample project.", { status: 403, code: "READ_ONLY" });
      if (!versionId) throw new ServiceError("Choose a version to restore.", { status: 400, code: "NOTHING_TO_SAVE" });
      const version = site.versions.find((item) => String(item._id) === String(versionId));
      if (!version) throw new ServiceError("Version not found.", { status: 404, code: "NOT_FOUND" });
      if (version.code === site.latestcode) {
        return { success: true, unchanged: true, message: "That version is already the current one.", code: site.latestcode, website: websiteToClient(site) };
      }
      site.latestcode = version.code;
      pushVersion(site, version.code, `Restored: ${version.note || "earlier version"}`);
      site.updatedAt = now();
      await dbPut("sites", site);
      return { success: true, unchanged: false, message: "Version restored.", code: site.latestcode, website: websiteToClient(site) };
    },
    publicSite: async (slug) => {
      const sites = await dbGetAll("sites");
      const site = sites.find((item) => item.slug === slug && item.deployed);
      if (!site) {
        throw new ServiceError("This link is not published. It may have been turned off by its owner, or it never existed.", { status: 404, code: "NOT_FOUND" });
      }
      return { success: true, title: site.title, code: site.latestcode, slug: site.slug };
    },
  },
  ai: {
    generate: async ({ prompt, style, signal, onEvent }) => {
      const user = await requireUser();
      const cleanPrompt = validatePrompt(prompt);
      await enforceTestDailyLimit(user);
      if ((user.credit ?? 0) < CREDIT_COSTS.generate) {
        throw new ServiceError(`You need ${CREDIT_COSTS.generate} credits to generate a website. You have ${user.credit}.`, { status: 402, code: "INSUFFICIENT_CREDITS" });
      }
      await adjustCredit(user._id, -CREDIT_COSTS.generate);
      let refunded = false;
      const refundOnce = async () => {
        if (refunded) return;
        refunded = true;
        await adjustCredit(user._id, CREDIT_COSTS.generate);
      };
      try {
        const { code, title } = generateSite({ prompt: cleanPrompt, style });
        await streamText(code, { signal, onEvent, statusMessage: "Designing your page — layout, styles and copy…" });
        if (signal.aborted) throw new DOMException("Aborted", "AbortError");
        const site = {
          _id: uid(),
          user: user._id,
          title,
          latestcode: code,
          slug: `site-${uid().slice(0, 8)}`,
          seeded: false,
          deployed: false,
          deployUrl: null,
          publishedAt: null,
          createdAt: now(),
          updatedAt: now(),
          conversation: [{ role: "user", content: cleanPrompt }, { role: "ai", content: "Generated your website." }],
          versions: [{ _id: uid(), code, note: "Initial generation", createdAt: now() }],
          allowRemix: false,
        };
        await dbPut("sites", site);
        const fresh = await dbGet("users", user._id);
        onEvent("done", { websiteId: site._id, title, slug: site.slug, code, message: "Generated your website.", remainingCredit: fresh?.credit ?? user.credit });
      } catch (error) {
        await refundOnce();
        const aborted = error?.name === "AbortError" || signal.aborted;
        const fresh = await dbGet("users", user._id);
        const remainingCredit = fresh?.credit ?? user.credit;
        if (aborted) {
          onEvent("error", { code: "CANCELLED", message: "Generation cancelled. Your credits were refunded.", remainingCredit });
          return;
        }
        onEvent("error", { code: error?.code || "GENERATION_FAILED", message: error instanceof ServiceError ? error.message : "Generation failed. Your credits were refunded.", remainingCredit });
      }
    },
    update: async (id, { prompt, signal, onEvent }) => {
      const user = await requireUser();
      const site = await findOwnedSite(id, user._id);
      if (site.seeded) throw new ServiceError("This is a read-only sample project.", { status: 403, code: "READ_ONLY" });
      const cleanPrompt = validatePrompt(prompt);
      const result = applyEdit(site.latestcode, cleanPrompt);
      if (!result) {
        throw new ServiceError(
          "I could not apply that edit. Try asking to change the colours, update the headline, add a pricing, FAQ or testimonials section, switch fonts or round the corners.",
          { status: 400, code: "UNSUPPORTED_EDIT" },
        );
      }
      if (result.code === site.latestcode) {
        const fresh = await dbGet("users", user._id);
        onEvent("done", { websiteId: site._id, title: site.title, code: site.latestcode, previousCode: site.latestcode, message: result.message, remainingCredit: fresh?.credit ?? user.credit });
        return;
      }
      await enforceTestDailyLimit(user);
      if ((user.credit ?? 0) < CREDIT_COSTS.edit) {
        throw new ServiceError(`You need ${CREDIT_COSTS.edit} credits for an AI edit. You have ${user.credit}.`, { status: 402, code: "INSUFFICIENT_CREDITS" });
      }
      await adjustCredit(user._id, -CREDIT_COSTS.edit);
      let refunded = false;
      const refundOnce = async () => {
        if (refunded) return;
        refunded = true;
        await adjustCredit(user._id, CREDIT_COSTS.edit);
      };
      try {
        await streamText(result.code, { signal, onEvent, statusMessage: "Applying your requested changes…" });
        if (signal.aborted) throw new DOMException("Aborted", "AbortError");
        const previousCode = site.latestcode;
        site.latestcode = result.code;
        pushVersion(site, result.code, result.message);
        site.conversation.push({ role: "user", content: cleanPrompt }, { role: "ai", content: result.message });
        site.updatedAt = now();
        await dbPut("sites", site);
        const fresh = await dbGet("users", user._id);
        onEvent("done", { websiteId: site._id, title: site.title, code: site.latestcode, previousCode, message: result.message, remainingCredit: fresh?.credit ?? user.credit });
      } catch (error) {
        await refundOnce();
        const aborted = error?.name === "AbortError" || signal.aborted;
        const fresh = await dbGet("users", user._id);
        const remainingCredit = fresh?.credit ?? user.credit;
        if (aborted) {
          onEvent("error", { code: "CANCELLED", message: "Edit cancelled. Your credits were refunded.", remainingCredit });
          return;
        }
        onEvent("error", { code: error?.code || "EDIT_FAILED", message: error instanceof ServiceError ? error.message : "The AI edit failed. Your credits were refunded.", remainingCredit });
      }
    },
  },
  payments: {
    config: async () => ({ configured: true, keyId: null, currency: "INR", plans: PUBLIC_PLANS }),
    history: async () => {
      const user = await requireUser();
      const orders = (await dbGetAll("orders")).filter((order) => order.user === user._id);
      orders.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      return { orders: orders.map(publicOrder) };
    },
    createOrder: async (planId, { billing } = {}) => {
      const user = await requireUser();
      const plan = getPlan(planId);
      if (!plan || plan.id === "free") throw new ServiceError("Choose a valid paid plan (pro or enterprise).", { status: 400, code: "INVALID_PLAN" });
      const createdAt = now();
      const cleanBilling = billing && typeof billing === "object" ? { ...billing } : null;
      const order = {
        id: `pay_${uid()}`,
        user: user._id,
        plan: plan.id,
        amount: plan.price * 100,
        currency: plan.currency,
        credits: plan.credits,
        status: "created",
        credited: false,
        createdAt,
        paidAt: null,
        razorpayOrderId: `order_${uid()}`,
        razorpayPaymentId: null,
        billing: cleanBilling,
        paymentMethod: null,
      };
      order.receiptNo = receiptNumberFor(order);
      await dbPut("orders", order);
      return { success: true, order: publicOrder(order), keyId: null, checkout: null };
    },
    simulate: async (orderId, outcome, { paymentMethod } = {}) => {
      const user = await requireUser();
      const order = await dbGet("orders", orderId);
      if (!order) throw new ServiceError("Payment order not found.", { status: 404, code: "NOT_FOUND" });
      if (order.user !== user._id) throw new ServiceError("This payment order belongs to another account.", { status: 403, code: "FORBIDDEN" });
      if (outcome === "success") {
        if (order.credited) {
          return { success: true, newlyCredited: false, message: "This payment was already verified.", order: publicOrder(order), user: publicUser(await dbGet("users", user._id)) };
        }
        order.status = "paid";
        order.credited = true;
        order.paidAt = now();
        order.paymentMethod = paymentMethod || order.paymentMethod || "card";
        order.razorpayPaymentId = `pay_${uid().slice(0, 14)}`;
        await dbPut("orders", order);
        const userDoc = await dbGet("users", user._id);
        userDoc.plan = order.plan;
        userDoc.credit = (userDoc.credit ?? 0) + order.credits;
        await dbPut("users", userDoc);
        return { success: true, newlyCredited: true, message: "Payment successful. Credits added to your account.", order: publicOrder(order), user: publicUser(userDoc) };
      }
      if (outcome === "failed") {
        order.status = "failed";
        order.paymentMethod = paymentMethod || order.paymentMethod || null;
        await dbPut("orders", order);
        return { success: false, message: "Payment failed. No credits were added.", order: publicOrder(order) };
      }
      if (outcome === "cancelled") {
        order.status = "cancelled";
        await dbPut("orders", order);
        return { success: false, message: "Payment cancelled. No credits were added.", order: publicOrder(order) };
      }
      throw new ServiceError("Unknown payment outcome.", { status: 400, code: "INVALID_OUTCOME" });
    },
    cancel: async (razorpayOrderId) => {
      const user = await requireUser();
      let order = await dbGet("orders", razorpayOrderId);
      if (!order) {
        const orders = (await dbGetAll("orders")).filter((item) => item.user === user._id);
        order = orders.find((item) => item.razorpayOrderId === razorpayOrderId || item.id === razorpayOrderId);
      }
      if (!order) throw new ServiceError("Payment order not found.", { status: 404, code: "NOT_FOUND" });
      if (order.user !== user._id) throw new ServiceError("This payment order belongs to another account.", { status: 403, code: "FORBIDDEN" });
      if (order.status === "paid" || order.credited) return { success: true, order: publicOrder(order) };
      order.status = "cancelled";
      await dbPut("orders", order);
      return { success: true, order: publicOrder(order) };
    },
  },
  templates: {
    list: async () => {
      const templates = listSampleTemplates();
      const user = await currentUser().catch(() => null);
      return {
        success: true,
        templates,
        counts: { free: templates.length, pro: 0 },
        canAccessPro: false,
        plan: user?.plan || "guest",
      };
    },
    get: async (id) => getSampleTemplate(id),
    download: async (id) => {
      const { template } = getSampleTemplate(id);
      return new Blob([template.code], { type: "text/html;charset=utf-8" });
    },
  },
};

export { localServices, PUBLIC_PLANS as localPublicPlans };
