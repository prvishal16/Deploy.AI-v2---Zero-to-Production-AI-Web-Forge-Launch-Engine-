import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ZipArchive } from "archiver";
import { planHasFullSamples } from "../config/plan.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const TEMPLATE_ROOT = path.join(__dirname, "..", "templates");

const LANGUAGE_BY_FILE = [
  [/\.html?$/i, "html"],
  [/\.css$/i, "css"],
  [/\.m?js$/i, "javascript"],
  [/\.jsx$/i, "javascript"],
  [/\.ts$/i, "typescript"],
  [/\.json$/i, "json"],
  [/\.md$/i, "markdown"],
  [/\.py$/i, "python"],
  [/\.java$/i, "java"],
  [/\.xml$/i, "xml"],
  [/\.ya?ml$/i, "yaml"],
  [/\.sql$/i, "sql"],
  [/\.properties$/i, "ini"],
  [/\.env(\.example)?$/i, "ini"],
];

function languageOf(filePath) {
  const base = path.basename(filePath);
  if (base === "Dockerfile") return "dockerfile";
  for (const [pattern, language] of LANGUAGE_BY_FILE) {
    if (pattern.test(base)) return language;
  }
  return "plaintext";
}

function loadManifest() {
  try {
    const raw = fs.readFileSync(path.join(TEMPLATE_ROOT, "manifest.json"), "utf8");
    const parsed = JSON.parse(raw);
    const free = Array.isArray(parsed?.free) ? parsed.free : [];
    const pro = Array.isArray(parsed?.pro) ? parsed.pro : [];
    return [
      ...free.map((entry) => ({ ...entry, tier: "free" })),
      ...pro.map((entry) => ({ ...entry, tier: "pro" })),
    ].filter((entry) => entry && typeof entry.id === "string" && entry.id);
  } catch {
    return [];
  }
}

function templateDir(entry) {
  const relative = typeof entry.dir === "string" && entry.dir ? entry.dir : "";
  const resolved = path.resolve(TEMPLATE_ROOT, relative);
  if (!resolved.startsWith(TEMPLATE_ROOT + path.sep)) return null;
  return resolved;
}

function fileList(entry) {
  return Array.isArray(entry.files) ? entry.files.filter((file) => typeof file === "string" && file) : [];
}

function canAccess(entry, user) {
  if (entry.tier !== "pro") return true;
  return Boolean(user && planHasFullSamples(user.plan));
}

function summarize(entry, user) {
  const locked = !canAccess(entry, user);
  return {
    id: entry.id,
    title: entry.title || entry.id,
    description: entry.description || "",
    tier: entry.tier,
    kind: entry.kind || (entry.tier === "free" ? "single-page" : "multi-file"),
    stack: entry.stack || "HTML",
    tags: Array.isArray(entry.tags) ? entry.tags : [],
    accent: entry.accent || "#2337d6",
    locked,
    available: !locked,
    fileCount: locked ? null : fileList(entry).length,
    artifactUrls: {
      screenshot: entry.screenshot ? `/templates/${entry.id}/artifact/screenshot` : null,
      runLog: entry.runLog ? `/templates/${entry.id}/artifact/run-log` : null,
    },
  };
}

function findEntry(id) {
  return loadManifest().find((entry) => entry.id === id) || null;
}

export function listTemplates(req, res) {
  const entries = loadManifest();
  const canPro = Boolean(req.user && planHasFullSamples(req.user.plan));
  const templates = entries.map((entry) => summarize(entry, req.user));
  return res.status(200).json({
    success: true,
    templates,
    counts: {
      free: entries.filter((entry) => entry.tier === "free").length,
      pro: entries.filter((entry) => entry.tier === "pro").length,
    },
    canAccessPro: canPro,
    plan: req.user?.plan || "guest",
    note: entries.length === 0 ? "Samples are being prepared." : undefined,
  });
}

export function getTemplate(req, res) {
  const entry = findEntry(req.params.id);
  if (!entry) {
    return res.status(404).json({ success: false, message: "Sample not found." });
  }
  if (!canAccess(entry, req.user)) {
    return res.status(403).json({
      success: false,
      code: "PRO_REQUIRED",
      message: "This is a Pro sample. Upgrade to Pro to open its source files, run notes and ZIP download.",
    });
  }

  const dir = templateDir(entry);
  if (!dir) return res.status(404).json({ success: false, message: "Sample not found." });

  const files = [];
  let totalBytes = 0;
  for (const relative of fileList(entry)) {
    const abs = path.resolve(dir, relative);
    if (!abs.startsWith(dir + path.sep)) continue;
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) continue;
    const content = fs.readFileSync(abs, "utf8");
    const size = Buffer.byteLength(content, "utf8");
    if (totalBytes + size > 600_000) {
      return res.status(500).json({ success: false, message: "This sample's source is too large to display." });
    }
    totalBytes += size;
    files.push({ path: relative, language: languageOf(relative), size, content });
  }

  if (files.length === 0) {
    return res.status(404).json({ success: false, message: "This sample's source files are not available yet." });
  }

  return res.status(200).json({
    success: true,
    template: {
      ...summarize(entry, req.user),
      entry: entry.entry || files[0].path,
      readme: files.find((file) => /^readme\.md$/i.test(file.path))?.content || "",
      files,
    },
  });
}

export function downloadTemplate(req, res, next) {
  const entry = findEntry(req.params.id);
  if (!entry) {
    return res.status(404).json({ success: false, message: "Sample not found." });
  }
  if (!canAccess(entry, req.user)) {
    return res.status(403).json({
      success: false,
      code: "PRO_REQUIRED",
      message: "ZIP downloads of Pro samples are available on the Pro plan.",
    });
  }
  const dir = templateDir(entry);
  if (!dir) return res.status(404).json({ success: false, message: "Sample not found." });

  const files = fileList(entry)
    .map((relative) => ({ relative, abs: path.resolve(dir, relative) }))
    .filter(({ abs }) => abs.startsWith(dir + path.sep) && fs.existsSync(abs) && fs.statSync(abs).isFile());

  if (files.length === 0) {
    return res.status(404).json({ success: false, message: "This sample's source files are not available yet." });
  }

  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", `attachment; filename="${entry.id}.zip"`);
  res.setHeader("Cache-Control", "no-store");

  const archive = new ZipArchive({ zlib: { level: 9 } });
  archive.on("warning", (error) => {
    if (error?.code !== "ENOENT") next(error);
  });
  archive.on("error", (error) => {
    if (!res.headersSent) next(error);
    else res.destroy(error);
  });
  archive.pipe(res);
  for (const { relative, abs } of files) {
    archive.file(abs, { name: `${entry.id}/${relative}` });
  }
  archive.finalize();
  return undefined;
}

export function templateArtifact(req, res) {
  const { kind } = req.params;
  const entry = findEntry(req.params.id);
  if (!entry) return res.status(404).json({ success: false, message: "Sample not found." });

  let relative = null;
  if (kind === "screenshot" && typeof entry.screenshot === "string" && entry.screenshot) relative = entry.screenshot;
  if (kind === "run-log" && typeof entry.runLog === "string" && entry.runLog) relative = entry.runLog;
  if (!relative) return res.status(404).json({ success: false, message: "Artifact not found." });

  if (entry.tier === "pro" && kind === "run-log" && !canAccess(entry, req.user)) {
    return res.status(403).json({ success: false, code: "PRO_REQUIRED", message: "Run notes for Pro samples are available on the Pro plan." });
  }

  const dir = templateDir(entry);
  const abs = dir ? path.resolve(dir, relative) : null;
  if (!abs || !abs.startsWith(dir + path.sep) || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
    return res.status(404).json({ success: false, message: "Artifact not found." });
  }

  const ext = path.extname(abs).toLowerCase();
  const type =
    ext === ".png" ? "image/png" : ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : ext === ".svg" ? "image/svg+xml" : "text/plain; charset=utf-8";
  res.setHeader("Content-Type", type);
  res.setHeader("Cache-Control", "public, max-age=300");
  return res.sendFile(abs);
}
