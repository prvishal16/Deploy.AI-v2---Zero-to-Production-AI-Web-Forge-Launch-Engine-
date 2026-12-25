import { lazy, Suspense, useCallback, useDeferredValue, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { FaArrowRight, FaWandMagicSparkles } from "react-icons/fa6";
import SiteHeader from "./SiteHeader.jsx";
import Footer from "./ui/Footer.jsx";
import Button from "./ui/Button.jsx";
import Dialog from "./ui/Dialog.jsx";
import SandboxFrame from "./ui/SandboxFrame.jsx";
import FitFrame from "./ui/FitFrame.jsx";
import { useToast } from "./ui/toastContext.js";
import { applyEdit, generateSite, getSampleTemplate } from "../services/sampleGenerator.js";
import { CREDIT_COSTS } from "../config/plan.js";
import { compactDiff, diffLines, diffStats } from "../lib/diff.js";

const MonacoEditor = lazy(async () => {
  await import("../monacoSetup.js");
  const mod = await import("@monaco-editor/react");
  return { default: mod.default };
});

const STARTER = {
  html: `<nav class="nav"><div class="container nav-inner"><a class="brand">Pedal &amp; Paw Cycles</a><button class="nav-toggle" aria-label="Open menu">&#9776;</button><div class="nav-links"><a href="#services">Services</a><a href="#pricing">Pricing</a><a href="#book">Book a repair</a></div></div></nav>
<section class="section hero"><div class="container"><h1 data-edit="headline">Pedal &amp; Paw Cycles</h1><p class="lead">Bike repairs, tune-ups and custom builds for riders in Pune.</p><a href="#book" class="btn">Book online &rarr;</a></div></section>
<section id="services" class="section"><div class="container"><h2>Services</h2><div class="grid grid-3">
<article class="card"><h3>Tune-up</h3><p class="muted">Gears, brakes, bolts and a full safety check.</p><span class="price">$25</span></article>
<article class="card"><h3>Puncture repair</h3><p class="muted">Tube or tyre, fixed while you wait.</p><span class="price">$12</span></article>
<article class="card"><h3>Custom build</h3><p class="muted">Build your dream bike from the frame up.</p><span class="price">From $450</span></article>
</div></div></section>
<section id="pricing" class="section"><div class="container"><h2>Pricing</h2><p class="muted">Simple, honest pricing with no hidden charges.</p></div></section>
<section id="book" class="section"><div class="container"><h2>Book a repair</h2><form class="contact-form" id="booking-form"><div class="field"><label>Your name</label><input type="text" required></div><div class="field"><label>Bike type</label><input type="text" required></div><div class="field"><label>What do you need?</label><textarea required></textarea></div><button class="btn" type="submit">Request booking</button></form></div></section>
<footer class="site-footer"><div class="container">Pedal &amp; Paw Cycles &middot; Built with Deploy.AI</div></footer>`,
  css: `* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: var(--font-body, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif); color: var(--ink); background: var(--bg); line-height: 1.55; }
a { color: var(--brand); text-decoration: none; }
h1, h2, h3 { font-family: var(--font); margin: 0 0 1rem; line-height: 1.2; }
h1 { font-size: 2rem; }
h2 { font-size: 1.4rem; margin-top: 2rem; }
p { margin: 0 0 1rem; }
.muted { color: var(--muted); font-size: 0.95rem; }
.lead { font-size: 1.15rem; color: var(--muted); max-width: 42rem; }
.container { max-width: 720px; padding: 0 1.25rem; margin: 0 auto; }
.section { padding: 4rem 0; }
.hero { padding: 5rem 0 6rem; text-align: center; }
.nav { position: sticky; top: 0; background: var(--surface); border-bottom: 1px solid var(--line); z-index: 10; }
.nav-inner { display: flex; align-items: center; justify-content: space-between; padding: 1rem 0; }
.brand { font-family: var(--font); font-weight: 800; font-size: 1.25rem; letter-spacing: 0.02em; }
.nav-toggle { display: none; background: none; border: 1px solid var(--line); padding: 0.4rem 0.6rem; color: var(--ink); cursor: pointer; font-size: 1.25rem; }
.nav-links { display: flex; gap: 1.6rem; list-style: none; margin: 0; padding: 0; font-size: 0.95rem; }
.nav-links a { color: var(--ink); }
.nav-links a:hover { color: var(--brand); }
@media (max-width: 640px) {
  .nav-toggle { display: block; }
  .nav-links { position: absolute; left: 0; right: 0; top: 100%; background: var(--surface); border-top: 1px solid var(--line); flex-direction: column; padding: 1rem; display: none; }
  .nav-links.open { display: flex; }
  .nav-links a { padding: 0.5rem 0; border-bottom: 1px solid var(--line); }
}
.btn { display: inline-flex; align-items: center; gap: 0.5rem; background: var(--brand); color: var(--brandInk, #fff); border: none; padding: 0.65rem 1.25rem; border-radius: var(--radius, 12px); font-weight: 700; font-size: 0.95rem; cursor: pointer; }
.btn:hover { filter: brightness(92%); }
.btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.grid { display: grid; gap: 1.25rem; margin-top: 1.5rem; }
.grid-3 { grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
.card { border: 1px solid var(--line); border-radius: var(--radius, 12px); padding: 1.25rem; background: var(--surface); }
.price { font-family: var(--font); font-weight: 800; color: var(--accent); }
.field { margin-bottom: 1rem; }
.field label { display: block; font-size: 0.85rem; font-weight: 700; margin-bottom: 0.35rem; color: var(--ink); }
.field input, .field textarea { width: 100%; padding: 0.55rem 0.75rem; border: 1px solid var(--line); border-radius: 8px; background: var(--field); color: var(--ink); font: inherit; }
.site-footer { margin-top: 3rem; padding: 2rem 0; border-top: 1px solid var(--line); color: var(--muted); font-size: 0.85rem; text-align: center; }
:root { --bg: #fbf7f0; --surface: #ffffff; --ink: #3e2a1d; --muted: #7a6354; --brand: #7a3e1d; --brand-ink: #fff7ee; --accent: #e8a33d; --accent-ink: #3e2a1d; --line: rgba(62,42,29,0.14); --field: #fff9ef; --radius: 16px; --font: "Georgia","Times New Roman",serif; --font-body: system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; }`,
  js: `(function(){
  const toggle = document.querySelector(".nav-toggle");
  const links = document.querySelector(".nav-links");
  if (toggle && links) toggle.addEventListener("click", () => { links.classList.toggle("open"); });
  const form = document.getElementById("booking-form");
  if (form) form.addEventListener("submit", (event) => {
    event.preventDefault();
    form.innerHTML = '<div class="card"><h3>Requested!</h3><p class="muted">We will confirm your booking shortly.</p></div>';
  });
})();`,
};

const EDIT_IDEAS = [
  "Switch colours to navy and yellow",
  "Add a pricing section",
  "Add an FAQ section",
  "Add testimonials",
  "Round the corners",
  "Change the headline to Ride in style",
];

const DEVICES = [
  { id: "desktop", label: "Desktop", width: "100%" },
  { id: "tablet", label: "Tablet", width: "768px" },
  { id: "mobile", label: "Mobile", width: "390px" },
];

function extractParts(full) {
  const styleMatch = String(full).match(/<style[\s\S]*?<\/style>/i);
  const scriptMatch = String(full).match(/<script[\s\S]*?<\/script>/i);
  const bodyMatch = String(full).match(/<body[\s\S]*?>([\s\S]*?)<\/body>/i);
  const stripTags = (tag) => (raw) =>
    String(raw).replace(new RegExp(`^<${tag}[^>]*>`), "").replace(new RegExp(`</${tag}>$`), "");
  return {
    css: styleMatch ? stripTags("style")(styleMatch[0]) : "",
    js: scriptMatch ? stripTags("script")(scriptMatch[0]).replace(/<\/script>/gi, "<\\/script>") : "",
    html: bodyMatch ? bodyMatch[1] : String(full),
  };
}

function combine(parts) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Playground preview</title>
<script>(function(){window.addEventListener("error",function(e){try{window.parent.postMessage({type:"deployai.preview-console",message:String(e.message||""),filename:String(e.filename||""),lineno:e.lineno||0},"*")}catch{}})()</script>
<style>${parts.css}</style>
</head>
<body>${parts.html}${parts.js ? `<script>${parts.js}</script>` : ""}</body>
</html>`;
}

function extractHeadline(code) {
  const match = String(code).match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  return match ? match[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() : "";
}

export default function Playground({ embedded = false, compact = false }) {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const authed = useSelector((state) => state.user.status) === "authenticated";

  const [parts, setParts] = useState(STARTER);
  const [tab, setTab] = useState("html");
  const [previewWidth, setPreviewWidth] = useState("desktop");
  const [prompt, setPrompt] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [busy, setBusy] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingGenerate, setPendingGenerate] = useState(null);
  const [diffView, setDiffView] = useState(null);
  const [consoleErrors, setConsoleErrors] = useState([]);
  const [origin, setOrigin] = useState({ prompt: "", template: "" });
  const [hydrated, setHydrated] = useState(false);

  const combined = combine(parts);
  const previewCode = useDeferredValue(combined);
  const combinedRef = useRef(combined);
  const broadcastRef = useRef(null);
  const previewRef = useRef(null);
  const undoStack = useRef([]);
  const didHydrate = useRef(false);

  useEffect(() => {
    if (!embedded) document.title = "Playground — Deploy.AI";
  }, [embedded]);

  useEffect(() => {
    if (didHydrate.current) return;
    didHydrate.current = true;
    const templateId = searchParams.get("template");
    if (templateId) {
      try {
        const { template } = getSampleTemplate(templateId);
        setParts(extractParts(template.code));
        setOrigin({ prompt: template.prompt || "", template: template.title || "" });
        setHydrated(true);
        return;
      } catch {
        toast.error("That sample could not be loaded — showing the starter page instead.");
      }
    }
    try {
      const raw = localStorage.getItem("deployai.playground.draft");
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.parts?.html) setParts({ html: saved.parts.html || "", css: saved.parts.css || "", js: saved.parts.js || "" });
        if (saved.tab) setTab(saved.tab);
        if (saved.origin) setOrigin(saved.origin);
      }
    } catch {
      // ignore corrupt draft
    }
    setHydrated(true);
  }, [searchParams, toast]);

  const broadcast = useCallback(
    (html) => {
      try {
        const channel = new BroadcastChannel("deployai.preview");
        channel.postMessage({ type: "deployai.preview-code", code: html });
        channel.close();
      } catch {
        // BroadcastChannel unavailable — the Preview tab still works with saved draft.
      }
    },
    [],
  );

  useEffect(() => {
    combinedRef.current = combined;
    if (!hydrated) return undefined;
    if (broadcastRef.current) clearTimeout(broadcastRef.current);
    broadcastRef.current = setTimeout(() => broadcast(combined), 400);
    return () => {
      if (broadcastRef.current) clearTimeout(broadcastRef.current);
    };
  }, [combined, broadcast, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem("deployai.playground.draft", JSON.stringify({ parts, tab, origin }));
      } catch {
        // ignore quota errors
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [parts, tab, origin, hydrated]);

  useEffect(() => {
    const onMessage = (event) => {
      if (!previewRef.current || event.source !== previewRef.current.contentWindow) return;
      const data = event?.data;
      if (data && data.type === "deployai.preview-console") {
        setConsoleErrors((prev) => [...prev, { message: data.message, filename: data.filename, lineno: data.lineno, time: Date.now() }].slice(-50));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const runGenerate = (rawPrompt) => {
    const trimmed = String(rawPrompt || "").trim();
    if (trimmed.length < 4) {
      toast.error("Describe the site in a few words first.");
      return;
    }
    setBusy("generate");
    setTimeout(() => {
      try {
        const { code } = generateSite({ prompt: trimmed });
        undoStack.current.push(combinedRef.current);
        setParts(extractParts(code));
        setTab("html");
        setPreviewWidth("desktop");
        setOrigin({ prompt: trimmed, template: "" });
        toast.success("Built from scratch — edit the code or refine it in plain English.");
      } catch {
        toast.error("Could not build that prompt. Try a different description.");
      } finally {
        setBusy("");
      }
    }, 450);
  };

  const handleGenerate = (event) => {
    event?.preventDefault();
    if (busy) return;
    const trimmed = prompt.trim();
    if (trimmed.length < 4) {
      toast.error("Describe the site in a few words first.");
      return;
    }
    if (combinedRef.current !== combine(STARTER)) {
      setPendingGenerate(trimmed);
      setConfirmOpen(true);
      return;
    }
    runGenerate(trimmed);
  };

  const handleAiEdit = (rawText) => {
    const trimmed = String(rawText ?? aiPrompt).trim();
    if (busy) return;
    if (!trimmed) {
      toast.error("Say what you want to change — e.g. “Add a pricing section”.");
      return;
    }
    const result = applyEdit(combinedRef.current, trimmed);
    if (!result) {
      toast.error("Try: change colours, update the headline, add a section (pricing, FAQ, testimonials, gallery, team…), switch fonts or round the corners.");
      return;
    }
    setDiffView({ before: combinedRef.current, after: result.code, message: result.message });
    setAiPrompt("");
  };

  const handleApplyAi = () => {
    if (!diffView) return;
    undoStack.current.push(combinedRef.current);
    setParts(extractParts(diffView.after));
    setDiffView(null);
    toast.success("Edit applied.");
  };

  const handleUndoLast = () => {
    const previous = undoStack.current.pop();
    if (!previous) {
      toast.info("Nothing to undo yet.");
      return;
    }
    setParts(extractParts(previous));
    toast.success("Undid the last change.");
  };

  const handleReset = () => {
    undoStack.current.push(combinedRef.current);
    setParts(STARTER);
    setTab("html");
    setOrigin({ prompt: "", template: "" });
    toast.success("Reset to the starter page.");
  };

  const handleDownload = () => {
    const blob = new Blob([combined], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "playground.html";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success("HTML file downloaded.");
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(combined);
      toast.success("Full HTML copied to clipboard.");
    } catch {
      toast.error("Clipboard is blocked here — use Download HTML instead.");
    }
  };

  const handleOpenPreview = () => {
    broadcast(combined);
    const opened = window.open("/preview", "_blank");
    if (!opened) {
      toast.error("Pop-up blocked — allow pop-ups for this site, then open Preview again.");
    }
  };

  const headline = extractHeadline(combined);
  const savePrompt = origin.prompt || (headline ? `A landing page for ${headline}` : "A landing page for my business");
  const saveHref = authed
    ? `/generate?prompt=${encodeURIComponent(savePrompt)}`
    : `/login?next=${encodeURIComponent("/generate")}`;
  const deviceWidth = DEVICES.find((item) => item.id === previewWidth)?.width || "100%";
  const language = { html: "html", css: "css", js: "javascript" }[tab];

  const content = (
    <div className={compact ? "min-w-0" : "mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6"}>
          {compact ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold leading-none text-navy/60">
                  Playground
                  {origin.template && (
                    <span className="ml-2 inline-block border-2 border-navy bg-signal px-1.5 py-0.5 text-[10px] font-bold leading-none text-navy">
                      Sample loaded: {origin.template}
                    </span>
                  )}
                </p>
                <h2 className="mt-1 text-lg font-extrabold tracking-tight sm:text-xl">Try it out. Write your HTML here and see it live.</h2>
              </div>
              <Button to={saveHref} size="sm">
                {authed ? `Build & save for real · ${CREDIT_COSTS.generate} cr` : "Sign in to save & publish"}
                <FaArrowRight size={10} aria-hidden="true" />
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-navy/60">Playground</p>
                <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Try it out. Write your HTML here and see it live.</h1>
                <p className="mt-2 max-w-2xl text-sm text-navy/70">
                  A free sandbox — edit HTML, CSS and JS directly, describe changes in plain English, and watch the preview update as you type. Nothing here is saved to your account.
                </p>
                {origin.template && (
                  <p className="mt-2 inline-block border-2 border-navy bg-signal px-2 py-0.5 text-xs font-bold">
                    Sample loaded: {origin.template}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button to={saveHref} size="sm">
                  {authed ? `Build & save for real · ${CREDIT_COSTS.generate} cr` : "Sign in to save & publish"}
                  <FaArrowRight size={10} aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}

          <div className={`flex flex-col border-2 border-navy bg-paper shadow-block-lg md:flex-row ${compact ? "mt-3 md:h-[400px]" : "mt-6 md:h-[640px]"}`}>
            <div className={`flex min-h-0 min-w-0 flex-col border-b-2 border-navy md:h-auto md:border-b-0 md:border-r-2 ${compact ? "h-[190px] md:w-[40%]" : "h-[360px] md:w-2/5"}`}>
              <div className="flex shrink-0 flex-wrap items-center gap-1 border-b-2 border-navy bg-paper px-2 py-1.5">
                {["html", "css", "js"].map((item) => (
                  <button
                    key={item}
                    type="button"
                    role="tab"
                    aria-selected={tab === item}
                    onClick={() => setTab(item)}
                    className={`border-2 px-3 py-1.5 text-xs font-bold transition-colors ${
                      tab === item ? "border-navy bg-navy text-white" : "border-transparent text-navy hover:bg-mist"
                    }`}
                  >
                    {item.toUpperCase()}
                  </button>
                ))}
                <span className="ml-auto pr-1 text-[11px] font-semibold text-navy/55">Editable code</span>
              </div>
              <div className="min-h-0 flex-1">
                <Suspense fallback={<div className="grid h-full place-items-center bg-mist text-xs font-semibold text-navy/60">Loading editor…</div>}>
                  <MonacoEditor
                    height="100%"
                    width="100%"
                    value={parts[tab] || ""}
                    language={language}
                    theme="light"
                    onChange={(value) => setParts((prev) => ({ ...prev, [tab]: value ?? "" }))}
                    options={{ minimap: { enabled: false }, fontSize: 12, lineHeight: 19, scrollBeyondLastLine: false, wordWrap: "on", padding: { top: 8, bottom: 8 } }}
                  />
                </Suspense>
              </div>
            </div>

            <div className={`flex min-h-0 min-w-0 flex-col md:h-auto md:flex-1 ${compact ? "h-[235px]" : "h-[440px]"}`}>
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-navy bg-paper px-3 py-1.5">
                <span className="text-xs font-bold text-navy">Live preview</span>
                <div className="flex items-center gap-1">
                  {DEVICES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPreviewWidth(item.id)}
                      className={`border-2 px-2 py-1 text-[10px] font-bold transition-colors ${
                        previewWidth === item.id ? "border-navy bg-navy text-white" : "border-transparent text-navy/70 hover:bg-mist"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleOpenPreview}
                    className="ml-1 border-2 border-navy bg-white px-2 py-1 text-[10px] font-bold text-navy hover:bg-mist"
                  >
                    Open tab
                  </button>
                </div>
              </div>
              <div className="relative min-h-0 flex-1 bg-mist">
                <div
                  className="absolute inset-y-0 left-1/2 w-full -translate-x-1/2 border-navy bg-white"
                  style={{ maxWidth: deviceWidth, borderLeftWidth: previewWidth === "desktop" ? 0 : 2, borderRightWidth: previewWidth === "desktop" ? 0 : 2 }}
                >
                  <FitFrame enabled={previewWidth === "desktop"}>
                    <SandboxFrame
                    ref={previewRef}
                    html={previewCode}
                    title="Playground preview"
                    className="block h-full w-full border-0 bg-white"
                  />
                  </FitFrame>
                </div>
              </div>
            </div>
          </div>

          <div className={compact ? "mt-3 grid gap-3 xl:grid-cols-2" : "mt-6 grid gap-5 lg:grid-cols-2"}>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                handleAiEdit();
              }}
              className={`border-2 border-navy bg-paper ${compact ? "p-3" : "p-4"}`}
            >
              <label htmlFor="playground-ai" className="flex items-center gap-1.5 text-sm font-bold">
                <FaWandMagicSparkles size={13} aria-hidden="true" />
                Refine it in plain English
              </label>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <input
                  id="playground-ai"
                  value={aiPrompt}
                  onChange={(event) => setAiPrompt(event.target.value)}
                  placeholder="e.g. Switch colours to navy and yellow"
                  className="min-w-0 flex-1 border-2 border-navy bg-white px-3 py-2 text-sm outline-none placeholder:text-navy/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
                  disabled={busy === "generate"}
                />
                <button
                  type="submit"
                  disabled={busy === "generate" || !aiPrompt.trim()}
                  className="shrink-0 border-2 border-navy bg-navy px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-cobalt disabled:cursor-not-allowed disabled:opacity-55"
                >
                  Apply edit
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {EDIT_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => handleAiEdit(idea)}
                    disabled={busy === "generate"}
                    className="border-2 border-navy/25 bg-mist px-2 py-0.5 text-[11px] font-semibold text-navy transition-colors hover:border-navy hover:bg-white disabled:opacity-50"
                  >
                    {idea}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-navy/60">You review a diff before anything changes, and undo is one click.</p>
            </form>

            <form onSubmit={handleGenerate} className="border-2 border-navy bg-paper p-4">
              <label htmlFor="playground-prompt" className="text-sm font-bold">
                Or start over from a prompt
              </label>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <input
                  id="playground-prompt"
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  placeholder="e.g. A landing page for a board game cafe"
                  className="min-w-0 flex-1 border-2 border-navy bg-white px-3 py-2 text-sm outline-none placeholder:text-navy/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
                  disabled={busy === "generate"}
                />
                <button
                  type="submit"
                  disabled={busy === "generate" || !prompt.trim()}
                  className="shrink-0 border-2 border-navy bg-cobalt px-3 py-2 text-xs font-bold text-white shadow-block-sm transition-colors hover:bg-cobalt-deep disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {busy === "generate" ? "Building…" : "Generate"}
                </button>
              </div>
              <p className="mt-2 text-[11px] text-navy/60">Free here in the playground. To save, edit and publish it, build it in your workspace ({CREDIT_COSTS.generate} credits).</p>

              <div className="mt-4 flex flex-wrap gap-2 border-t-2 border-navy/10 pt-3">
                <button type="button" onClick={handleReset} className="border-2 border-navy bg-white px-3 py-1.5 text-xs font-bold text-navy hover:bg-mist">
                  Reset starter
                </button>
                <button type="button" onClick={handleUndoLast} className="border-2 border-navy bg-white px-3 py-1.5 text-xs font-bold text-navy hover:bg-mist">
                  Undo last change
                </button>
                <button type="button" onClick={handleCopy} className="border-2 border-navy bg-white px-3 py-1.5 text-xs font-bold text-navy hover:bg-mist">
                  Copy HTML
                </button>
                <button type="button" onClick={handleDownload} className="border-2 border-navy bg-white px-3 py-1.5 text-xs font-bold text-navy hover:bg-mist">
                  Download HTML
                </button>
                <Link to={saveHref} className="ml-auto inline-flex items-center gap-1 border-2 border-navy bg-signal px-3 py-1.5 text-xs font-bold text-navy hover:bg-signal-deep">
                  {authed ? "Build & save" : "Sign in to save"}
                  <FaArrowRight size={9} aria-hidden="true" />
                </Link>
              </div>
            </form>
          </div>

          {consoleErrors.length > 0 && (
            <div className="mt-5 max-h-[200px] overflow-auto border-2 border-navy bg-white p-4 shadow-block-sm">
              <p className="mb-2 text-xs font-bold text-navy/60">Console (from the preview)</p>
              <ul className="font-mono text-[11px] leading-relaxed text-navy/70">
                {consoleErrors.slice().reverse().map((entry, index) => (
                  <li key={index}>
                    {entry.message} {entry.filename ? `— ${entry.filename}:${entry.lineno}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}
    </div>
  );

  const dialogs = (
    <>
      <Dialog
        open={confirmOpen}
        onClose={() => {
          setConfirmOpen(false);
          setPendingGenerate(null);
        }}
        title="Replace your current code?"
        description="Generating from a new prompt replaces everything in the editor. Your saved draft will be overwritten."
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setConfirmOpen(false);
                setPendingGenerate(null);
              }}
              className="border-2 border-navy bg-white px-3 py-1.5 text-xs font-bold text-navy hover:bg-mist"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmOpen(false);
                const trimmed = pendingGenerate;
                setPendingGenerate(null);
                runGenerate(trimmed);
              }}
              className="border-2 border-navy bg-cobalt px-3 py-1.5 text-xs font-bold text-white shadow-block hover:bg-cobalt-deep"
            >
              Yes, replace
            </button>
          </>
        }
      />

      <Dialog
        open={Boolean(diffView)}
        onClose={() => setDiffView(null)}
        title="Review change"
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setDiffView(null)} className="border-2 border-navy bg-white px-3 py-1.5 text-xs font-bold text-navy hover:bg-mist">
              Keep current
            </button>
            <button type="button" onClick={handleApplyAi} className="border-2 border-navy bg-cobalt px-3 py-1.5 text-xs font-bold text-white shadow-block hover:bg-cobalt-deep">
              Apply change
            </button>
          </>
        }
      >
        <p className="mb-3 text-sm text-navy/75">{diffView?.message || "Here is what will change."}</p>
        <div className="max-h-[55vh] overflow-auto border-2 border-navy bg-paper">
          {diffView ? (
            <div>
              <p className="mb-2 flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="border-2 border-navy bg-success-soft px-1.5 py-0.5 text-success">+{diffStats(diffLines(diffView.before, diffView.after)).added} added</span>
                <span className="border-2 border-navy bg-danger-soft px-1.5 py-0.5 text-danger">-{diffStats(diffLines(diffView.before, diffView.after)).removed} removed</span>
              </p>
              <div className="font-mono text-[11px] leading-relaxed">
                {compactDiff(diffLines(diffView.before, diffView.after)).map((row, index) => (
                  <div key={index} className={`flex ${row.type === "added" ? "bg-success-soft" : row.type === "removed" ? "bg-danger-soft" : ""}`}>
                    <span className="w-7 shrink-0 select-none border-r-2 border-navy/10 px-1 text-right text-navy/40">{row.oldNo ?? ""}</span>
                    <span className="w-7 shrink-0 select-none border-r-2 border-navy/10 px-1 text-right text-navy/40">{row.newNo ?? ""}</span>
                    <span className="min-w-0 flex-1 whitespace-pre-wrap break-all pr-2">{row.text || " "}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </Dialog>
    </>
  );

  if (embedded) {
    return (
      <>
        {content}
        {dialogs}
      </>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-mist text-navy">
      <SiteHeader />
      <main className="min-w-0 flex-1">{content}</main>
      <Footer />
      {dialogs}
    </div>
  );
}
