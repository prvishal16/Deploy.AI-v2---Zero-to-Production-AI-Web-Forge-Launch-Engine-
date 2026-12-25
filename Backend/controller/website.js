import mongoose from "mongoose";
import { nanoid } from "nanoid";
import website from "../model/website.js";
import { CREDIT_COSTS } from "../config/plan.js";
import { getClientUrls } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";
import { messageToClient } from "../utils/serialize.js";
import extractHtml, { isUsableHtml, createLeadingFenceFilter } from "../utils/extract.js";
import { startSSE, sendSSE } from "../utils/sse.js";
import {
  chargeCredits,
  refundCredits,
  enforceTestDailyLimit,
  getCreditBalance,
} from "../services/credits.js";
import {
  buildGenerateMessages,
  buildUpdateMessages,
  makeTitleFromPrompt,
  MAX_PROMPT_CHARS,
  MAX_CODE_CHARS_FOR_AI,
  STYLE_OPTIONS,
} from "../services/aiPrompts.js";

const MAX_VERSIONS = 20;
const MAX_CODE_CHARS = 500000;

function normalizePrompt(raw) {
  if (typeof raw !== "string") {
    throw new HttpError(400, "Tell us what website you want to build.", "PROMPT_REQUIRED");
  }
  const prompt = raw.replace(/\r\n/g, "\n").trim();
  if (prompt.length === 0) {
    throw new HttpError(400, "Tell us what website you want to build.", "PROMPT_REQUIRED");
  }
  if (prompt.length < 4) {
    throw new HttpError(400, "Tell us a little more about the website you want (at least a few words).", "PROMPT_TOO_SHORT");
  }
  if (prompt.length > MAX_PROMPT_CHARS) {
    throw new HttpError(400, `Your prompt is too long. Keep it under ${MAX_PROMPT_CHARS} characters.`, "PROMPT_TOO_LONG");
  }
  return prompt;
}

function replyError(res, error) {
  const status = error instanceof HttpError ? error.status : 500;
  if (status >= 500) console.error("Website API error:", error?.message || error);
  return res.status(status).json({
    success: false,
    message: status >= 500 ? "Something went wrong on our side. Please try again." : error.message,
    ...(error?.code ? { code: error.code } : {}),
  });
}

function websiteToClient(site, { includeCode = true, includeConversation = false } = {}) {
  const base = {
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
  };
  if (includeCode) base.latestcode = site.latestcode;
  if (includeConversation) base.conversation = (site.converasation || []).map(messageToClient);
  return base;
}

async function findOwnedSite(req) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return null;
  return website.findOne({ _id: id, user: req.user._id });
}

function versionMeta(version) {
  return {
    _id: String(version._id),
    note: version.note || "",
    createdAt: version.createdAt,
    size: (version.code || "").length,
  };
}

function pushVersion(site, code, note) {
  site.versions.push({ code, note: String(note || "").slice(0, 160), createdAt: new Date() });
  const overflow = site.versions.length - MAX_VERSIONS;
  if (overflow > 0) site.versions.splice(0, overflow);
}

function recordManualVersion(site, code) {
  const last = site.versions[site.versions.length - 1];
  if (last && last.note === "Manual edit") {
    last.code = code;
    last.createdAt = new Date();
  } else {
    pushVersion(site, code, "Manual edit");
  }
}

export const GenerateData = async (req, res) => {
  let user;
  let prompt;
  try {
    user = req.user;
    prompt = normalizePrompt(req.body?.prompt);
    const styleId = typeof req.body?.style === "string" && STYLE_OPTIONS[req.body.style] ? req.body.style : null;

    if (req.app.locals.ai?.available === false) {
      throw new HttpError(
        503,
        "AI generation is not configured on this server yet. Ask the owner to set OPENROUTER_API_KEY (or GROQ_API_KEY).",
        "AI_NOT_CONFIGURED",
      );
    }

    await enforceTestDailyLimit(user, req.ip);

    const charged = await chargeCredits(user._id, CREDIT_COSTS.generate);
    if (!charged) {
      const balance = await getCreditBalance(user._id);
      throw new HttpError(
        402,
        `You need ${CREDIT_COSTS.generate} credits to generate a website. You have ${balance}.`,
        "INSUFFICIENT_CREDITS",
      );
    }

    let refunded = false;
    const refundOnce = async () => {
      if (refunded) return;
      refunded = true;
      await refundCredits(user._id, CREDIT_COSTS.generate);
    };

    startSSE(res);
    let finished = false;
    const abort = new AbortController();
    const onClose = () => {
      if (!finished) abort.abort();
    };
    res.on("close", onClose);

    try {
      const { system, user: userMessage } = buildGenerateMessages(prompt, styleId);
      const filterLeading = createLeadingFenceFilter();
      let raw = "";

      sendSSE(res, "status", { stage: "generating", message: "Writing your website…", credits: CREDIT_COSTS.generate });

      for await (const chunk of req.app.locals.ai.streamCompletion({
        system,
        user: userMessage,
        signal: abort.signal,
      })) {
        raw += chunk;
        const clean = filterLeading(chunk);
        if (clean) sendSSE(res, "delta", { text: clean });
      }

      if (abort.signal.aborted) {
        throw new HttpError(499, "Generation cancelled. Your credits were refunded.", "CANCELLED");
      }

      const code = extractHtml(raw);
      if (!isUsableHtml(code)) {
        throw new HttpError(502, "The AI returned an incomplete page. Your credits were refunded.", "INVALID_AI_OUTPUT");
      }

      const title = makeTitleFromPrompt(prompt);
      const aiMessage = "Generated your website.";
      const slug = nanoid(10);

      const site = await website.create({
        user: user._id,
        title,
        latestcode: code,
        slug,
        converasation: [
          { role: "user", content: prompt },
          { role: "ai", content: aiMessage },
        ],
        versions: [{ code, note: "Initial generation", createdAt: new Date() }],
      });

      const remainingCredit = await getCreditBalance(user._id);
      finished = true;
      res.off("close", onClose);
      sendSSE(res, "done", {
        websiteId: String(site._id),
        title,
        slug,
        code,
        message: aiMessage,
        remainingCredit,
      });
      res.end();
    } catch (error) {
      await refundOnce();
      const remainingCredit = await getCreditBalance(user._id);
      const aborted = abort.signal.aborted;
      if (!aborted && !(error instanceof HttpError && error.code === "CANCELLED")) {
        console.error("Generate failed:", error?.message || error);
      }
      finished = true;
      res.off("close", onClose);
      if (!res.writableEnded && !res.destroyed) {
        sendSSE(res, "error", {
          code: aborted ? "CANCELLED" : error?.code || "GENERATION_FAILED",
          message: aborted
            ? "Generation cancelled. Your credits were refunded."
            : `${error instanceof HttpError && error.status < 500 ? error.message : "Generation failed. Your credits were refunded."}`,
          remainingCredit,
        });
        res.end();
      }
    }
    return undefined;
  } catch (error) {
    if (res.headersSent) {
      return res.end();
    }
    return replyError(res, error);
  }
};

export const GetWebsiteById = async (req, res, next) => {
  try {
    const singlewebsite = await findOwnedSite(req);
    if (!singlewebsite) {
      return res.status(404).json({ message: "Website not found.", success: false });
    }
    return res.status(200).json({
      success: true,
      website: websiteToClient(singlewebsite, { includeCode: true, includeConversation: true }),
    });
  } catch (error) {
    return next(error);
  }
};

export const changewebsite = async (req, res) => {
  try {
    const prompt = normalizePrompt(req.body?.prompt);
    const singlewebsite = await findOwnedSite(req);
    if (!singlewebsite) {
      return res.status(404).json({ message: "Website not found.", success: false });
    }
    if (singlewebsite.seeded) {
      return res.status(403).json({ message: "This is a read-only sample project.", success: false, code: "READ_ONLY" });
    }
    if (singlewebsite.latestcode.length > MAX_CODE_CHARS_FOR_AI) {
      return res.status(400).json({
        message: "This page is too large for AI edits. Edit the code manually instead.",
        success: false,
        code: "CODE_TOO_LARGE",
      });
    }

    if (req.app.locals.ai?.available === false) {
      throw new HttpError(
        503,
        "AI generation is not configured on this server yet. Ask the owner to set OPENROUTER_API_KEY (or GROQ_API_KEY).",
        "AI_NOT_CONFIGURED",
      );
    }

    await enforceTestDailyLimit(req.user, req.ip);

    const charged = await chargeCredits(req.user._id, CREDIT_COSTS.edit);
    if (!charged) {
      const balance = await getCreditBalance(req.user._id);
      return res.status(402).json({
        message: `You need ${CREDIT_COSTS.edit} credits to make an AI edit. You have ${balance}.`,
        success: false,
        code: "INSUFFICIENT_CREDITS",
      });
    }

    let refunded = false;
    const refundOnce = async () => {
      if (refunded) return;
      refunded = true;
      await refundCredits(req.user._id, CREDIT_COSTS.edit);
    };

    const previousCode = singlewebsite.latestcode;
    startSSE(res);
    let finished = false;
    const abort = new AbortController();
    const onClose = () => {
      if (!finished) abort.abort();
    };
    res.on("close", onClose);

    try {
      const { system, user: userMessage } = buildUpdateMessages(previousCode, prompt);
      const filterLeading = createLeadingFenceFilter();
      let raw = "";

      sendSSE(res, "status", { stage: "generating", message: "Applying your change…", credits: CREDIT_COSTS.edit });

      for await (const chunk of req.app.locals.ai.streamCompletion({
        system,
        user: userMessage,
        signal: abort.signal,
      })) {
        raw += chunk;
        const clean = filterLeading(chunk);
        if (clean) sendSSE(res, "delta", { text: clean });
      }

      if (abort.signal.aborted) {
        throw new HttpError(499, "Edit cancelled. Your credits were refunded.", "CANCELLED");
      }

      const code = extractHtml(raw);
      if (!isUsableHtml(code)) {
        throw new HttpError(502, "The AI returned an incomplete page. Your credits were refunded.", "INVALID_AI_OUTPUT");
      }

      const aiMessage = "Applied your requested changes.";
      singlewebsite.converasation.push(
        { role: "user", content: prompt },
        { role: "ai", content: aiMessage },
      );
      singlewebsite.latestcode = code;
      pushVersion(singlewebsite, code, aiMessage);
      await singlewebsite.save();

      const remainingCredit = await getCreditBalance(req.user._id);
      finished = true;
      res.off("close", onClose);
      sendSSE(res, "done", {
        websiteId: String(singlewebsite._id),
        title: singlewebsite.title,
        code,
        previousCode,
        message: aiMessage,
        remainingCredit,
      });
      res.end();
    } catch (error) {
      await refundOnce();
      const remainingCredit = await getCreditBalance(req.user._id);
      const aborted = abort.signal.aborted;
      if (!aborted && !(error instanceof HttpError && error.code === "CANCELLED")) {
        console.error("AI edit failed:", error?.message || error);
      }
      finished = true;
      res.off("close", onClose);
      if (!res.writableEnded && !res.destroyed) {
        sendSSE(res, "error", {
          code: aborted ? "CANCELLED" : error?.code || "EDIT_FAILED",
          message: aborted
            ? "Edit cancelled. Your credits were refunded."
            : `${error instanceof HttpError && error.status < 500 ? error.message : "The AI edit failed. Your credits were refunded."}`,
          remainingCredit,
        });
        res.end();
      }
    }
    return undefined;
  } catch (error) {
    if (res.headersSent) return res.end();
    return replyError(res, error);
  }
};

export const SaveWebsite = async (req, res, next) => {
  try {
    const singlewebsite = await findOwnedSite(req);
    if (!singlewebsite) {
      return res.status(404).json({ message: "Website not found.", success: false });
    }
    if (singlewebsite.seeded) {
      return res.status(403).json({ message: "This is a read-only sample project.", success: false, code: "READ_ONLY" });
    }

    const body = req.body || {};
    const hasTitle = body.title !== undefined;
    const hasCode = body.code !== undefined;
    if (!hasTitle && !hasCode) {
      return res.status(400).json({ message: "Nothing to save.", success: false });
    }

    if (hasTitle) {
      if (typeof body.title !== "string") {
        return res.status(400).json({ message: "Title must be text.", success: false });
      }
      const title = body.title.trim();
      if (!title) return res.status(400).json({ message: "Title cannot be empty.", success: false });
      if (title.length > 80) return res.status(400).json({ message: "Title must be 80 characters or fewer.", success: false });
      singlewebsite.title = title;
    }

    if (hasCode) {
      if (typeof body.code !== "string" || body.code.length === 0) {
        return res.status(400).json({ message: "Code cannot be empty.", success: false });
      }
      if (body.code.length > MAX_CODE_CHARS) {
        return res.status(413).json({ message: "Code is too large to save (max 500,000 characters).", success: false });
      }
      if (singlewebsite.latestcode !== body.code) {
        singlewebsite.latestcode = body.code;
        recordManualVersion(singlewebsite, body.code);
      }
    }

    await singlewebsite.save();
    return res.status(200).json({
      success: true,
      savedAt: singlewebsite.updatedAt,
      website: websiteToClient(singlewebsite, { includeCode: true, includeConversation: false }),
    });
  } catch (error) {
    return next(error);
  }
};

export const DeleteWebsite = async (req, res, next) => {
  try {
    const singlewebsite = await findOwnedSite(req);
    if (!singlewebsite) {
      return res.status(404).json({ message: "Website not found.", success: false });
    }
    if (singlewebsite.seeded) {
      return res.status(403).json({ message: "Seeded sample projects cannot be deleted.", success: false, code: "READ_ONLY" });
    }
    await singlewebsite.deleteOne();
    return res.status(200).json({ success: true, message: "Website deleted." });
  } catch (error) {
    return next(error);
  }
};

export const DuplicateWebsite = async (req, res, next) => {
  try {
    const singlewebsite = await findOwnedSite(req);
    if (!singlewebsite) {
      return res.status(404).json({ message: "Website not found.", success: false });
    }
    const title = `${singlewebsite.title} (copy)`.slice(0, 80);
    const copy = await website.create({
      user: req.user._id,
      title,
      latestcode: singlewebsite.latestcode,
      slug: nanoid(10),
      converasation: [],
      versions: [{ code: singlewebsite.latestcode, note: "Duplicated", createdAt: new Date() }],
      allowRemix: singlewebsite.allowRemix,
    });
    return res.status(201).json({ success: true, website: websiteToClient(copy) });
  } catch (error) {
    return next(error);
  }
};

export const ListVersions = async (req, res, next) => {
  try {
    const singlewebsite = await findOwnedSite(req);
    if (!singlewebsite) {
      return res.status(404).json({ message: "Website not found.", success: false });
    }
    const versions = [...singlewebsite.versions].reverse().map(versionMeta);
    return res.status(200).json({ success: true, versions });
  } catch (error) {
    return next(error);
  }
};

export const GetVersion = async (req, res, next) => {
  try {
    const { versionId } = req.params;
    if (!mongoose.isValidObjectId(versionId)) {
      return res.status(404).json({ message: "Version not found.", success: false });
    }
    const singlewebsite = await findOwnedSite(req);
    if (!singlewebsite) {
      return res.status(404).json({ message: "Website not found.", success: false });
    }
    const version = singlewebsite.versions.id(versionId);
    if (!version) {
      return res.status(404).json({ message: "Version not found.", success: false });
    }
    return res.status(200).json({
      success: true,
      version: {
        _id: String(version._id),
        note: version.note || "",
        createdAt: version.createdAt,
        code: version.code,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const RestoreVersion = async (req, res, next) => {
  try {
    const { versionId } = req.body || {};
    if (!versionId || !mongoose.isValidObjectId(versionId)) {
      return res.status(400).json({ message: "Choose a version to restore.", success: false });
    }
    const singlewebsite = await findOwnedSite(req);
    if (!singlewebsite) {
      return res.status(404).json({ message: "Website not found.", success: false });
    }
    if (singlewebsite.seeded) {
      return res.status(403).json({ message: "This is a read-only sample project.", success: false, code: "READ_ONLY" });
    }
    const version = singlewebsite.versions.id(versionId);
    if (!version) {
      return res.status(404).json({ message: "Version not found.", success: false });
    }

    if (version.code === singlewebsite.latestcode) {
      return res.status(200).json({
        success: true,
        unchanged: true,
        message: "That version is already the current one.",
        code: singlewebsite.latestcode,
        website: websiteToClient(singlewebsite, { includeCode: true, includeConversation: false }),
      });
    }

    const label = `Restored: ${version.note || "earlier version"}`;
    singlewebsite.latestcode = version.code;
    pushVersion(singlewebsite, version.code, label);
    await singlewebsite.save();

    return res.status(200).json({
      success: true,
      unchanged: false,
      message: "Version restored.",
      code: singlewebsite.latestcode,
      website: websiteToClient(singlewebsite, { includeCode: true, includeConversation: false }),
    });
  } catch (error) {
    return next(error);
  }
};

export const getingallwebsite = async (req, res, next) => {
  try {
    const allwebsite = await website
      .find({ user: req.user._id })
      .sort({ updatedAt: -1 })
      .limit(100);
    return res.status(200).json({
      success: true,
      websites: allwebsite.map((site) => websiteToClient(site, { includeCode: true })),
    });
  } catch (error) {
    return next(error);
  }
};

export const deploywebsite = async (req, res, next) => {
  try {
    const singlewebsite = await findOwnedSite(req);
    if (!singlewebsite) {
      return res.status(404).json({ message: "Website not found.", success: false });
    }
    if (singlewebsite.seeded) {
      return res.status(403).json({ message: "Seeded sample projects cannot be published.", success: false, code: "READ_ONLY" });
    }

    if (!singlewebsite.slug) {
      singlewebsite.slug = nanoid(10);
    }
    const base = getClientUrls()[0];
    singlewebsite.deployed = true;
    singlewebsite.publishedAt = new Date();
    singlewebsite.deployUrl = `${base}/site/${singlewebsite.slug}`;
    await singlewebsite.save();

    return res.status(200).json({
      success: true,
      deployed: true,
      url: singlewebsite.deployUrl,
      slug: singlewebsite.slug,
      publishedAt: singlewebsite.publishedAt,
    });
  } catch (error) {
    return next(error);
  }
};

export const unpublishWebsite = async (req, res, next) => {
  try {
    const singlewebsite = await findOwnedSite(req);
    if (!singlewebsite) {
      return res.status(404).json({ message: "Website not found.", success: false });
    }
    singlewebsite.deployed = false;
    await singlewebsite.save();
    return res.status(200).json({
      success: true,
      deployed: false,
      slug: singlewebsite.slug || null,
      message: "This link is now turned off.",
    });
  } catch (error) {
    return next(error);
  }
};

export const getPublicSite = async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").trim();
    if (!slug || slug.length > 64) {
      return res.status(404).json({ message: "This site is not published.", success: false });
    }
    const singlewebsite = await website.findOne({ slug, deployed: true }).select("title latestcode");
    if (!singlewebsite) {
      return res.status(404).json({ message: "This site is not published.", success: false });
    }
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ title: singlewebsite.title, code: singlewebsite.latestcode });
  } catch (error) {
    return next(error);
  }
};

export const getbyslug = getPublicSite;
