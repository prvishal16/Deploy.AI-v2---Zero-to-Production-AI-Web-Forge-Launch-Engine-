import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { FaArrowRight, FaDownload, FaEye, FaLock, FaRegClone } from "react-icons/fa6";
import SiteHeader from "../components/SiteHeader.jsx";
import Footer from "../components/ui/Footer.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import Button from "../components/ui/Button.jsx";
import Dialog from "../components/ui/Dialog.jsx";
import SandboxFrame from "../components/ui/SandboxFrame.jsx";
import { useToast } from "../components/ui/toastContext.js";
import { useServices } from "../services/mode.jsx";
import { getErrorMessage } from "../api.js";
import { errorStatus } from "../services/errors.js";
import { CREDIT_COSTS } from "../config/plan.js";

const FILTERS = [
  { id: "all", label: "All samples" },
  { id: "free", label: "Free" },
  { id: "pro", label: "Pro" },
];

function TemplateThumb({ item }) {
  if (item.code && !item.locked) {
    return (
      <div className="relative h-44 overflow-hidden border-b-2 border-navy bg-paper">
        <SandboxFrame
          html={item.code}
          title={`Preview of ${item.title}`}
          tabIndex={-1}
          loading="lazy"
          className="pointer-events-none absolute left-0 top-0 h-[528px] w-[300%] origin-top-left scale-[0.3334] border-0 bg-paper"
        />
      </div>
    );
  }
  return (
    <div
      className="relative flex h-44 items-center justify-center overflow-hidden border-b-2 border-navy"
      style={{ backgroundColor: item.accent || "#2337d6" }}
    >
      <span className="border-2 border-navy bg-paper px-4 py-2 text-2xl font-black tracking-tight text-navy shadow-block-sm">
        {String(item.title || item.id || "S").slice(0, 1).toUpperCase()}
      </span>
      <span className="absolute bottom-2 left-2 border-2 border-navy bg-paper px-2 py-0.5 text-[10px] font-bold text-navy">
        {item.kind === "multi-file" ? "Multi-file project" : String(item.stack || "HTML")}
      </span>
      {item.locked && (
        <span className="absolute right-2 top-2 inline-flex items-center gap-1 border-2 border-navy bg-signal px-2 py-0.5 text-[10px] font-bold text-navy">
          <FaLock size={9} aria-hidden="true" />
          Pro
        </span>
      )}
    </div>
  );
}

export default function Templates() {
  const services = useServices();
  const toast = useToast();
  const navigate = useNavigate();
  const authed = useSelector((state) => state.user.status) === "authenticated";
  const [templates, setTemplates] = useState([]);
  const [counts, setCounts] = useState({ free: 0, pro: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [previewState, setPreviewState] = useState(null);
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    document.title = "Templates — Deploy.AI";
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    services.templates
      .list()
      .then((result) => {
        if (!active) return;
        const list = Array.isArray(result) ? result : result?.templates || [];
        setTemplates(list);
        setCounts(
          result?.counts || {
            free: list.filter((item) => item.tier !== "pro").length,
            pro: list.filter((item) => item.tier === "pro").length,
          },
        );
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, "Could not load the template gallery."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [services]);

  const visible = useMemo(() => {
    if (filter === "free") return templates.filter((item) => item.tier !== "pro");
    if (filter === "pro") return templates.filter((item) => item.tier === "pro");
    return templates;
  }, [templates, filter]);

  const openPreview = async (item) => {
    if (item.locked) {
      toast.info("This is a Pro sample. Upgrade to Pro to open its source files.");
      navigate("/upgrade");
      return;
    }
    if (item.code) {
      navigate(`/playground?template=${encodeURIComponent(item.id)}`);
      return;
    }
    setPreviewState({ id: item.id, title: item.title, loading: true, code: "", files: [], error: "" });
    try {
      const res = await services.templates.get(item.id);
      const template = res?.template || {};
      const files = Array.isArray(template.files) ? template.files : [];
      const htmlFile =
        files.find((file) => file.path === template.entry && /\.html?$/i.test(file.path)) ||
        files.find((file) => /\.html?$/i.test(file.path));
      setPreviewState({
        id: item.id,
        title: item.title,
        loading: false,
        code: htmlFile?.content || "",
        files,
        error: htmlFile ? "" : "This sample is a multi-file project without a standalone preview page. Download the ZIP to inspect the source.",
      });
    } catch (err) {
      setPreviewState({
        id: item.id,
        title: item.title,
        loading: false,
        code: "",
        files: [],
        error: getErrorMessage(err, "Could not load this sample."),
      });
    }
  };

  const handleDownload = async (item) => {
    if (item.locked) {
      navigate("/upgrade");
      return;
    }
    setBusyId(item.id);
    try {
      const blob = await services.templates.download(item.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${item.id}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success(`${item.title} downloaded as a ready-to-run project.`);
    } catch (err) {
      if (errorStatus(err) === 401) {
        toast.error("Sign in to download this sample.");
      } else {
        toast.error(getErrorMessage(err, "Could not download this sample."));
      }
    } finally {
      setBusyId("");
    }
  };

  const buildHref = (item) =>
    authed && item.prompt ? `/generate?prompt=${encodeURIComponent(item.prompt)}` : "/login";

  return (
    <div className="flex min-h-dvh flex-col bg-mist text-navy">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-navy/60">Templates</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Start from a proven layout</h1>
            <p className="mt-2 max-w-2xl text-sm text-navy/70">
              Real, ready-to-run sample sites. Open one in the free Playground, use its prompt as a starting point in your workspace ({CREDIT_COSTS.generate} credits), or read every line of the source.
            </p>
          </div>
          <Button to="/playground" variant="secondary">
            Open Playground
            <FaArrowRight size={11} aria-hidden="true" />
          </Button>
        </div>

        {(counts.free > 0 || counts.pro > 0) && (
          <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Filter samples">
            {FILTERS.filter((entry) => entry.id !== "pro" || counts.pro > 0 || templates.some((item) => item.tier === "pro")).map((entry) => {
              const count = entry.id === "all" ? templates.length : entry.id === "free" ? counts.free : counts.pro;
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === entry.id}
                  onClick={() => setFilter(entry.id)}
                  className={`border-2 px-3 py-1.5 text-xs font-bold transition-colors ${
                    filter === entry.id ? "border-navy bg-navy text-white" : "border-navy bg-paper text-navy hover:bg-mist"
                  }`}
                >
                  {entry.label} <span className="opacity-70">({count})</span>
                </button>
              );
            })}
          </div>
        )}

        {error ? (
          <div className="mt-8">
            <EmptyState title="Templates unavailable" description={error} action={<Button to="/">Back home</Button>} />
          </div>
        ) : loading ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
            {[0, 1, 2].map((item) => (
              <div key={item} className="border-2 border-navy bg-paper shadow-block">
                <div className="h-44 w-full animate-pulse border-b-2 border-navy bg-mist" />
                <div className="space-y-3 p-5">
                  <div className="h-5 w-2/3 animate-pulse bg-mist" />
                  <div className="h-3 w-full animate-pulse bg-mist" />
                  <div className="h-3 w-4/5 animate-pulse bg-mist" />
                </div>
              </div>
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              title="No samples in this view"
              description="Try another filter, or open the Playground and build something from scratch."
              action={<Button to="/playground">Open Playground</Button>}
            />
          </div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((item) => (
              <article key={item.id} className="flex flex-col border-2 border-navy bg-paper shadow-block">
                <TemplateThumb item={item} />
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="min-w-0 flex-1 text-lg font-extrabold leading-snug">{item.title}</h2>
                    <span
                      className={`shrink-0 border-2 border-navy px-2 py-0.5 text-[10px] font-bold ${
                        item.locked ? "bg-signal" : item.tier === "pro" ? "bg-navy text-white" : "bg-mist"
                      }`}
                    >
                      {item.locked ? "Pro · locked" : item.tier === "pro" ? "Pro" : "Free"}
                    </span>
                  </div>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-navy/70">{item.description || "Ready-to-run sample project."}</p>
                  <div className="mt-4 flex flex-wrap gap-1.5 text-[11px]">
                    {(item.tags || []).slice(0, 3).map((tag) => (
                      <span key={tag} className="border-2 border-navy/25 bg-mist px-2 py-0.5 font-semibold text-navy/80">
                        {tag}
                      </span>
                    ))}
                    {typeof item.fileCount === "number" && item.fileCount > 1 && (
                      <span className="border-2 border-navy/25 bg-mist px-2 py-0.5 font-semibold text-navy/80">{item.fileCount} files</span>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {item.locked ? (
                      <Button to="/upgrade" size="sm" variant="secondary">
                        <FaLock size={10} aria-hidden="true" />
                        Unlock with Pro
                      </Button>
                    ) : item.code ? (
                      <>
                        <Button size="sm" onClick={() => openPreview(item)}>
                          <FaEye size={11} aria-hidden="true" />
                          Open in Playground
                        </Button>
                        <Button to={buildHref(item)} size="sm" variant="secondary">
                          <FaRegClone size={10} aria-hidden="true" />
                          {authed ? "Use prompt" : "Sign in to use"}
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button size="sm" onClick={() => openPreview(item)}>
                          <FaEye size={11} aria-hidden="true" />
                          Preview
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => handleDownload(item)} disabled={busyId === item.id}>
                          <FaDownload size={10} aria-hidden="true" />
                          {busyId === item.id ? "Preparing…" : "Download ZIP"}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <section className="mt-10 border-2 border-navy bg-paper p-5 shadow-block-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-extrabold">Want something made just for you?</h2>
              <p className="mt-1 max-w-xl text-sm text-navy/70">
                Describe your business in a sentence and Deploy.AI builds a custom, fully responsive website you can refine and publish.
              </p>
            </div>
            <Button to={authed ? "/generate" : "/login"}>
              {authed ? `Generate a site · ${CREDIT_COSTS.generate} credits` : "Start free — 100 credits"}
              <FaArrowRight size={11} aria-hidden="true" />
            </Button>
          </div>
        </section>
      </main>
      <Footer />

      <Dialog
        open={Boolean(previewState)}
        onClose={() => setPreviewState(null)}
        title={previewState ? `Preview — ${previewState.title}` : "Preview"}
        size="lg"
        footer={
          previewState ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setPreviewState(null)}>
                Close
              </Button>
              {previewState.files.length > 0 && (
                <Button size="sm" onClick={() => handleDownload(visible.find((item) => item.id === previewState.id) || previewState)}>
                  <FaDownload size={10} aria-hidden="true" />
                  Download ZIP
                </Button>
              )}
            </>
          ) : null
        }
      >
        {previewState?.loading ? (
          <p className="flex items-center gap-3 p-4 text-sm text-navy/70" role="status">
            <span className="h-4 w-4 animate-spin border-2 border-cobalt border-t-transparent" aria-hidden="true" />
            Loading sample…
          </p>
        ) : previewState?.error ? (
          <p className="border-2 border-dashed border-navy/40 p-4 text-sm text-navy/70">{previewState.error}</p>
        ) : previewState?.code ? (
          <SandboxFrame html={previewState.code} title={`Preview of ${previewState.title}`} className="h-[64dvh] w-full border-2 border-navy bg-paper" />
        ) : null}
      </Dialog>
    </div>
  );
}
