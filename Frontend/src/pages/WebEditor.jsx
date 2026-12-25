import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  FaArrowLeft,
  FaArrowUpRightFromSquare,
  FaClockRotateLeft,
  FaCodeCompare,
  FaCopy,
  FaDownload,
  FaEye,
  FaFloppyDisk,
  FaPaperPlane,
  FaRegClone,
  FaRocket,
  FaRotateLeft,
  FaStop,
} from "react-icons/fa6";
import Button from "../components/ui/Button.jsx";
import Dialog from "../components/ui/Dialog.jsx";
import SandboxFrame from "../components/ui/SandboxFrame.jsx";
import { useToast } from "../components/ui/toastContext.js";
import { getErrorMessage, isAbortError, isUnauthorized } from "../api.js";
import { useServices } from "../services/mode.jsx";
import { errorStatus } from "../services/errors.js";
import { CREDIT_COSTS, formatDate } from "../config/plan.js";
import { compactDiff, diffLines, diffStats } from "../lib/diff.js";
import { formatBytes, relativeTime } from "../lib/format.js";
import { clearSession, updateUser } from "../redux/userSlice.js";

const MonacoEditor = lazy(async () => {
  await import("../monacoSetup.js");
  const mod = await import("@monaco-editor/react");
  return { default: mod.default };
});

const MAX_PROMPT = 2000;
const AUTOSAVE_MS = 2500;
const CHAT_MIN = 240;
const CHAT_MAX = 520;
const PREVIEW_MIN = 24;
const PREVIEW_MAX = 55;

const chatExamples = [
  "Switch the colour scheme to navy and yellow",
  "Add a pricing section",
  "Add an FAQ section",
  "Round the corners",
];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function SplitHandle({ label, onStart, onKeyResize }) {
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      tabIndex={0}
      onPointerDown={onStart}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          onKeyResize(-16);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          onKeyResize(16);
        }
      }}
      className="hidden w-2 shrink-0 cursor-col-resize touch-none items-center justify-center border-x-2 border-transparent bg-mist hover:border-navy hover:bg-signal focus-visible:border-navy lg:flex"
    >
      <span className="h-8 w-0.5 bg-navy/40" aria-hidden="true" />
    </div>
  );
}

function DiffView({ before, after }) {
  const rows = useMemo(() => compactDiff(diffLines(before, after)), [before, after]);
  const stats = useMemo(() => diffStats(diffLines(before, after)), [before, after]);

  if (before === after) {
    return (
      <p className="border-2 border-navy bg-mist p-3 text-sm">
        This version is identical to the code in the editor.
      </p>
    );
  }

  return (
    <div>
      <p className="mb-2 flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="border-2 border-navy bg-success-soft px-1.5 py-0.5 text-success">+{stats.added} added</span>
        <span className="border-2 border-navy bg-danger-soft px-1.5 py-0.5 text-danger">−{stats.removed} removed</span>
        <span className="font-medium text-navy/60">Left is first, right is second.</span>
      </p>
      <div className="max-h-[52dvh] overflow-auto border-2 border-navy bg-paper font-mono text-[11px] leading-relaxed">
        {rows.map((row, index) =>
          row.type === "gap" ? (
            <p
              key={row.key}
              className="border-y-2 border-navy/15 bg-mist px-3 py-1 text-center text-[10px] font-bold text-navy/60"
            >
              {row.text}
            </p>
          ) : (
            <div
              key={index}
              className={`flex ${
                row.type === "added" ? "bg-success-soft" : row.type === "removed" ? "bg-danger-soft" : ""
              }`}
            >
              <span className="w-7 shrink-0 select-none border-r-2 border-navy/10 px-1 text-right text-navy/40">
                {row.oldNo ?? ""}
              </span>
              <span className="w-7 shrink-0 select-none border-r-2 border-navy/10 px-1 text-right text-navy/40">
                {row.newNo ?? ""}
              </span>
              <span
                className={`w-4 shrink-0 select-none text-center font-bold ${
                  row.type === "added" ? "text-success" : row.type === "removed" ? "text-danger" : "text-transparent"
                }`}
                aria-hidden="true"
              >
                {row.type === "added" ? "+" : row.type === "removed" ? "−" : " "}
              </span>
              <span className="min-w-0 flex-1 whitespace-pre-wrap break-all pr-2">{row.text || " "}</span>
            </div>
          ),
        )}
      </div>
    </div>
  );
}

function EditorSession({ id }) {
  const user = useSelector((state) => state.user.userData);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const services = useServices();

  const [siteMeta, setSiteMeta] = useState(null);
  const [code, setCode] = useState("");
  const [savedCode, setSavedCode] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [lastEdit, setLastEdit] = useState(null);

  const [editPrompt, setEditPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState("");
  const [aiStreamed, setAiStreamed] = useState(0);
  const [aiError, setAiError] = useState("");

  const [historyOpen, setHistoryOpen] = useState(false);
  const [versions, setVersions] = useState([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [versionsError, setVersionsError] = useState("");
  const [diffView, setDiffView] = useState(null);
  const [restoringId, setRestoringId] = useState(null);

  const [mobileView, setMobileView] = useState("code");
  const [device, setDevice] = useState("desktop");
  const [fullPreview, setFullPreview] = useState(false);
  const [chatWidth, setChatWidth] = useState(320);
  const [previewPct, setPreviewPct] = useState(36);

  const abortRef = useRef(null);
  const mountedRef = useRef(true);
  const chatEndRef = useRef(null);
  const saveRef = useRef(null);
  const panelsRef = useRef(null);
  const autosaveBlockedRef = useRef(null);

  const readOnly = Boolean(siteMeta?.seeded);
  const dirty = code !== savedCode;
  const deployed = Boolean(siteMeta?.deployed);
  const credits = user?.credit ?? 0;
  const notEnoughForEdit = credits < CREDIT_COSTS.edit;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await services.sites.get(id);
        if (!active) return;
        const site = res.website;
        setSiteMeta(site);
        setCode(site.latestcode || "");
        setSavedCode(site.latestcode || "");
        setMessages(Array.isArray(site.conversation) ? site.conversation : []);
        setSavedAt(site.updatedAt || null);
        autosaveBlockedRef.current = null;
        document.title = `${site.title} — Editor — Deploy.AI`;
      } catch (error) {
        if (!active) return;
        if (isUnauthorized(error)) {
          dispatch(clearSession());
          return;
        }
        setLoadError({
          status: errorStatus(error),
          message: getErrorMessage(error, "Could not open this site."),
        });
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [id, dispatch, services]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: "end" });
  }, [messages, aiLoading]);

  useEffect(() => {
    if (!dirty || readOnly) return undefined;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty, readOnly]);

  const refreshSession = useCallback(async () => {
    try {
      const res = await services.auth.me();
      if (res?.user && mountedRef.current) dispatch(updateUser(res.user));
    } catch {
      // The balance will refresh on the next page load.
    }
  }, [dispatch, services]);

  const persistCode = useCallback(async () => {
    setSaving(true);
    autosaveBlockedRef.current = null;
    try {
      const res = await services.sites.update(id, { code });
      const saved = res.website?.latestcode ?? code;
      setSavedCode(saved);
      setSavedAt(res.savedAt || new Date().toISOString());
      setSiteMeta((prev) => (prev ? { ...prev, updatedAt: res.website?.updatedAt || prev.updatedAt } : prev));
      setLastEdit(null);
      return true;
    } catch (error) {
      if (isUnauthorized(error)) {
        dispatch(clearSession());
        return false;
      }
      toast.error(getErrorMessage(error, "Could not save your changes."));
      return false;
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  }, [code, dispatch, id, toast, services]);

  const handleSave = useCallback(async () => {
    if (readOnly || !dirty || saving || aiLoading) return;
    const ok = await persistCode();
    if (ok && mountedRef.current) toast.success("Saved.");
  }, [readOnly, dirty, saving, aiLoading, persistCode, toast]);

  saveRef.current = handleSave;

  useEffect(() => {
    if (readOnly || !dirty || !code || aiLoading || saving) return undefined;
    if (autosaveBlockedRef.current === code) return undefined;
    const snapshot = code;
    const timer = setTimeout(async () => {
      if (!mountedRef.current) return;
      const ok = await persistCode();
      if (!ok && mountedRef.current) autosaveBlockedRef.current = snapshot;
    }, AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [code, dirty, readOnly, aiLoading, saving, persistCode]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveRef.current?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const loadVersions = useCallback(async () => {
    setVersionsLoading(true);
    setVersionsError("");
    try {
      const res = await services.sites.versions(id);
      if (mountedRef.current) setVersions(Array.isArray(res.versions) ? res.versions : []);
    } catch (error) {
      if (isUnauthorized(error)) {
        dispatch(clearSession());
        return;
      }
      if (mountedRef.current) setVersionsError(getErrorMessage(error, "Could not load version history."));
    } finally {
      if (mountedRef.current) setVersionsLoading(false);
    }
  }, [dispatch, id, services]);

  const openHistory = () => {
    setHistoryOpen(true);
    loadVersions();
  };

  const handleCompareVersion = async (version) => {
    try {
      const res = await services.sites.version(id, version._id);
      const versionCode = res.version?.code ?? "";
      setDiffView({
        source: "version",
        title: version.note || "Saved version",
        beforeLabel: `Version · ${formatDate(version.createdAt)}`,
        afterLabel: "Current editor code",
        before: versionCode,
        after: code,
        versionId: version._id,
      });
    } catch (error) {
      if (isUnauthorized(error)) dispatch(clearSession());
      else toast.error(getErrorMessage(error, "Could not load that version."));
    }
  };

  const handleReviewAiEdit = () => {
    if (!lastEdit) return;
    setDiffView({
      source: "ai",
      title: "Last AI edit",
      beforeLabel: "Before the AI edit",
      afterLabel: "After the AI edit",
      before: lastEdit.before,
      after: lastEdit.after,
      versionId: null,
    });
  };

  const handleRestoreVersion = async (versionId) => {
    if (restoringId || readOnly) return;
    setRestoringId(versionId);
    try {
      const res = await services.sites.restore(id, { versionId });
      const restored = res.code ?? res.website?.latestcode ?? "";
      setCode(restored);
      setSavedCode(restored);
      setSavedAt(new Date().toISOString());
      setLastEdit(null);
      autosaveBlockedRef.current = null;
      setDiffView(null);
      setHistoryOpen(false);
      toast.success(res.message || "Version restored.");
      loadVersions();
    } catch (error) {
      if (isUnauthorized(error)) dispatch(clearSession());
      else toast.error(getErrorMessage(error, "Could not restore that version."));
    } finally {
      if (mountedRef.current) setRestoringId(null);
    }
  };

  const handleUndoAi = async () => {
    if (!lastEdit || readOnly || saving || aiLoading) return;
    setSaving(true);
    try {
      const res = await services.sites.update(id, { code: lastEdit.before });
      const restored = res.website?.latestcode ?? lastEdit.before;
      setCode(restored);
      setSavedCode(restored);
      setSavedAt(res.savedAt || new Date().toISOString());
      setLastEdit(null);
      autosaveBlockedRef.current = null;
      toast.success("Reverted to the version before the AI edit.");
    } catch (error) {
      if (isUnauthorized(error)) dispatch(clearSession());
      else toast.error(getErrorMessage(error, "Could not revert the edit."));
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (publishing || readOnly || aiLoading) return;
    setPublishing(true);
    try {
      if (dirty) {
        const ok = await persistCode();
        if (!ok) return;
      }
      const res = await services.sites.deploy(id);
      setSiteMeta((prev) =>
        prev
          ? {
              ...prev,
              deployed: true,
              deployUrl: res.url,
              slug: res.slug,
              publishedAt: res.publishedAt,
            }
          : prev,
      );
      toast.success("Published. Your shareable link is live.");
    } catch (error) {
      if (isUnauthorized(error)) dispatch(clearSession());
      else toast.error(getErrorMessage(error, "Could not publish this site."));
    } finally {
      if (mountedRef.current) setPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    if (publishing || readOnly || aiLoading) return;
    setPublishing(true);
    try {
      await services.sites.unpublish(id);
      setSiteMeta((prev) => (prev ? { ...prev, deployed: false } : prev));
      toast.success("Link turned off. Publish again whenever you are ready.");
    } catch (error) {
      if (isUnauthorized(error)) dispatch(clearSession());
      else toast.error(getErrorMessage(error, "Could not unpublish this site."));
    } finally {
      if (mountedRef.current) setPublishing(false);
    }
  };

  const handleCopyLink = async () => {
    const link = siteMeta?.deployUrl || (siteMeta?.slug ? `${window.location.origin}/site/${siteMeta.slug}` : "");
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Live link copied.");
    } catch {
      toast.error(`Could not copy automatically. The link is ${link}`);
    }
  };

  const handleDuplicate = async () => {
    if (duplicating || aiLoading) return;
    setDuplicating(true);
    try {
      const res = await services.sites.duplicate(id);
      toast.success("Editable copy created. Opening it now…");
      navigate(`/editor/${res.website._id}`);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not duplicate this site."));
      if (mountedRef.current) setDuplicating(false);
    }
  };

  const handleDownload = () => {
    const name =
      String(siteMeta?.title || "site")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || "site";
    const blob = new Blob([code], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${name}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success("HTML file downloaded.");
  };

  const cancelAi = () => {
    abortRef.current?.abort();
  };

  const handleAsk = async (event) => {
    event?.preventDefault();
    if (aiLoading || readOnly) return;
    const trimmed = editPrompt.trim();
    if (!trimmed) {
      setAiError("Describe what you want to change.");
      return;
    }
    if (trimmed.length < 4) {
      setAiError("Add a little more detail so the AI knows what to change.");
      return;
    }
    if ((user?.credit ?? 0) < CREDIT_COSTS.edit) {
      setAiError(`You need ${CREDIT_COSTS.edit} credits for an AI edit.`);
      return;
    }

    setAiError("");
    const controller = new AbortController();
    abortRef.current = controller;
    setAiLoading(true);
    setAiStatus("Preparing your change…");
    setAiStreamed(0);

    if (code !== savedCode) {
      setAiStatus("Saving your manual edits first…");
      const ok = await persistCode();
      if (!ok) {
        if (mountedRef.current) {
          setAiLoading(false);
          setAiStatus("");
          setAiError("Your manual edits could not be saved, so the AI change was not started.");
        }
        return;
      }
    }

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setEditPrompt("");

    let donePayload = null;
    let streamError = null;
    let failed = false;

    try {
      await services.ai.update(id, {
        prompt: trimmed,
        signal: controller.signal,
        onEvent: (event, data) => {
          if (!mountedRef.current) return;
          if (event === "status") {
            setAiStatus(data?.message || "Applying your change…");
          } else if (event === "delta") {
            if (typeof data?.text === "string") setAiStreamed((count) => count + data.text.length);
          } else if (event === "done") {
            donePayload = data;
          } else if (event === "error") {
            streamError = data;
          }
        },
      });
    } catch (error) {
      if (isUnauthorized(error)) {
        dispatch(clearSession());
        return;
      }
      failed = true;
      if (isAbortError(error)) {
        streamError = { message: "Edit cancelled. Your credits were refunded.", code: "CANCELLED" };
      } else {
        streamError = {
          message: getErrorMessage(error, "The AI edit failed."),
          code: error?.code || "",
          remainingCredit: undefined,
          status: errorStatus(error),
        };
      }
    }

    if (!mountedRef.current) return;
    abortRef.current = null;
    setAiLoading(false);
    setAiStatus("");
    setAiStreamed(0);

    if (donePayload) {
      setCode(donePayload.code);
      setSavedCode(donePayload.code);
      setSavedAt(new Date().toISOString());
      setLastEdit({ before: donePayload.previousCode, after: donePayload.code });
      setMessages((prev) => [...prev, { role: "ai", content: donePayload.message || "Applied your requested changes." }]);
      if (typeof donePayload.remainingCredit === "number") dispatch(updateUser({ credit: donePayload.remainingCredit }));
      setSiteMeta((prev) => (prev ? { ...prev, updatedAt: new Date().toISOString() } : prev));
      toast.success("AI edit applied and saved.");
      return;
    }

    setMessages((prev) => {
      const next = [...prev];
      const last = next[next.length - 1];
      if (last && last.role === "user" && last.content === trimmed) next.pop();
      return next;
    });
    setEditPrompt(trimmed);

    if (controller.signal.aborted) {
      setAiError("Edit cancelled. Your credits were refunded.");
      await refreshSession();
      return;
    }

    if (streamError?.status === 401) {
      dispatch(clearSession());
      return;
    }
    if (typeof streamError?.remainingCredit === "number") {
      dispatch(updateUser({ credit: streamError.remainingCredit }));
    }
    if (!failed && streamError?.code === "CANCELLED") {
      setAiError("Edit cancelled. Your credits were refunded.");
      await refreshSession();
      return;
    }
    setAiError(streamError?.message || "The AI edit failed. Your credits were refunded.");
  };

  const startChatResize = (event) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = chatWidth;
    const onMove = (moveEvent) => setChatWidth(clamp(startWidth + (moveEvent.clientX - startX), CHAT_MIN, CHAT_MAX));
    const stop = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", stop);
  };

  const startPreviewResize = (event) => {
    event.preventDefault();
    const startX = event.clientX;
    const startPct = previewPct;
    const containerWidth = panelsRef.current?.clientWidth || window.innerWidth;
    const onMove = (moveEvent) => {
      const deltaPct = ((startX - moveEvent.clientX) / containerWidth) * 100;
      setPreviewPct(clamp(startPct + deltaPct, PREVIEW_MIN, PREVIEW_MAX));
    };
    const stop = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", stop);
  };

  if (loading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-mist px-6" role="status" aria-live="polite">
        <div className="flex items-center gap-3 border-2 border-navy bg-paper px-5 py-4 text-sm font-semibold shadow-block">
          <span className="h-4 w-4 animate-spin border-2 border-cobalt border-t-transparent" aria-hidden="true" />
          Opening editor…
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-mist px-4 py-10">
        <div className="w-full max-w-md border-2 border-navy bg-paper p-6 shadow-block-lg">
          <p className="text-xs font-semibold text-navy/60">{loadError.status === 404 ? "Not found" : "Could not open editor"}</p>
          <h1 className="mt-1 text-2xl font-extrabold">
            {loadError.status === 404 ? "This site does not exist or is not yours." : "The editor could not load this site."}
          </h1>
          <p className="mt-2 text-sm text-navy/70">{loadError.message}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {loadError.status !== 404 && (
              <Button onClick={() => window.location.reload()}>Reload</Button>
            )}
            <Button to="/dashbord" variant="secondary">
              Back to dashboard
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const title = siteMeta?.title || "Untitled site";
  const saveLabel = saving ? "Saving…" : dirty ? "Save changes" : "Saved";
  const previewWidth = device === "tablet" ? "768px" : device === "mobile" ? "390px" : "100%";
  const statusLine = readOnly
    ? "Read-only sample project"
    : saving
      ? "Saving…"
      : dirty
        ? "Unsaved changes · autosaving shortly"
        : "All changes saved";
  const diffIsEmpty = diffView ? diffView.before === diffView.after : true;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-mist text-navy">
      <header className="flex shrink-0 flex-wrap items-center gap-2 border-b-2 border-navy bg-paper px-3 py-2 sm:px-4">
        <Link
          to="/dashbord"
          className="grid h-9 w-9 shrink-0 place-items-center border-2 border-navy bg-paper hover:bg-mist"
          aria-label="Back to dashboard"
          title="Back to dashboard"
        >
          <FaArrowLeft size={13} aria-hidden="true" />
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-sm font-extrabold sm:text-base" title={title}>
              {title}
            </h1>
            {readOnly ? (
              <span className="shrink-0 border-2 border-navy bg-mist px-1.5 py-0.5 text-[10px] font-bold">Sample</span>
            ) : deployed ? (
              <span className="shrink-0 border-2 border-navy bg-signal px-1.5 py-0.5 text-[10px] font-bold">Published</span>
            ) : (
              <span className="shrink-0 border-2 border-navy bg-paper px-1.5 py-0.5 text-[10px] font-bold">Draft</span>
            )}
          </div>
          <p className="truncate text-[11px] text-navy/60" aria-live="polite">
            {statusLine}
            {!readOnly && !dirty && savedAt
              ? ` · ${new Date(savedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`
              : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {!readOnly && (
            <Button
              size="sm"
              onClick={handleSave}
              disabled={!dirty || saving || aiLoading}
              aria-label={dirty ? "Save changes (Ctrl+S)" : "All changes saved"}
              title="Save changes (Ctrl+S)"
              className="shadow-block-sm"
            >
              <FaFloppyDisk size={12} aria-hidden="true" />
              <span>{saveLabel}</span>
            </Button>
          )}
          {!readOnly && deployed && (
            <>
              <Button variant="secondary" size="sm" onClick={handleCopyLink} aria-label="Copy live link" title="Copy live link">
                <FaCopy size={12} aria-hidden="true" />
                <span className="hidden sm:inline">Copy link</span>
              </Button>
              <a
                href={siteMeta?.deployUrl || `/site/${siteMeta?.slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 border-2 border-navy bg-paper px-2.5 py-1.5 text-xs font-bold text-navy shadow-block-sm transition-transform duration-100 hover:bg-mist active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
                aria-label="Open live link in a new tab"
                title="Open live link in a new tab"
              >
                <FaArrowUpRightFromSquare size={11} aria-hidden="true" />
                <span className="hidden sm:inline">Live link</span>
              </a>
              <Button variant="secondary" size="sm" onClick={handleUnpublish} disabled={publishing || aiLoading}>
                {publishing ? "Working…" : "Unpublish"}
              </Button>
            </>
          )}
          {!readOnly && !deployed && (
            <Button
              variant="signal"
              size="sm"
              onClick={handlePublish}
              disabled={publishing || saving || aiLoading}
              title="Publish this site to a public link"
            >
              <FaRocket size={12} aria-hidden="true" />
              {publishing ? "Publishing…" : "Publish"}
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={openHistory} aria-label="Version history" title="Version history">
            <FaClockRotateLeft size={12} aria-hidden="true" />
            <span className="hidden xl:inline">History</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setFullPreview(true)}
            aria-label="Open full preview"
            title="Full preview"
          >
            <FaEye size={12} aria-hidden="true" />
            <span className="hidden xl:inline">Preview</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleDownload}
            aria-label="Download HTML file"
            title="Download HTML file"
          >
            <FaDownload size={12} aria-hidden="true" />
          </Button>
        </div>
      </header>

      <div className="flex shrink-0 gap-1 border-b-2 border-navy bg-paper px-3 py-1.5 lg:hidden" role="tablist" aria-label="Editor panels">
        {[
          { id: "chat", label: "AI edits" },
          { id: "code", label: "Code" },
          { id: "preview", label: "Preview" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={mobileView === item.id}
            onClick={() => setMobileView(item.id)}
            className={`flex-1 border-2 px-2 py-1.5 text-xs font-bold ${
              mobileView === item.id ? "border-navy bg-navy text-white" : "border-transparent hover:bg-mist"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div ref={panelsRef} className="flex min-h-0 flex-1">
        <aside
          style={{ "--chat-w": `${chatWidth}px` }}
          className={`${
            mobileView === "chat" ? "flex" : "hidden"
          } min-h-0 w-full shrink-0 flex-col border-r-2 border-navy bg-paper lg:flex lg:w-[var(--chat-w)] lg:min-w-[240px] lg:max-w-[520px]`}
          aria-label="AI edits"
        >
          <div className="shrink-0 border-b-2 border-navy px-4 py-3">
            <h2 className="text-sm font-extrabold">AI edits</h2>
            <p className="mt-0.5 text-xs text-navy/65">
              {CREDIT_COSTS.edit} credits per change · {credits} credits left
            </p>
          </div>

          {readOnly && (
            <div className="mx-3 mt-3 shrink-0 border-2 border-navy bg-signal p-3 text-xs leading-relaxed">
              <p className="font-bold">This sample is read-only.</p>
              <p className="mt-1">Duplicate it to get an editable copy you can run AI edits on or publish.</p>
              <Button size="sm" onClick={handleDuplicate} disabled={duplicating} className="mt-2 w-full">
                <FaRegClone size={11} aria-hidden="true" />
                {duplicating ? "Creating copy…" : "Duplicate to edit"}
              </Button>
            </div>
          )}

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 && !aiLoading && (
              <div className="border-2 border-dashed border-navy/40 p-3 text-xs leading-relaxed text-navy/70">
                <p className="font-bold text-navy">Ask for a change in plain words.</p>
                <ul className="mt-2 space-y-1.5">
                  {chatExamples.map((example) => (
                    <li key={example}>“{example}”</li>
                  ))}
                </ul>
              </div>
            )}
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`border-2 border-navy p-2.5 text-xs leading-relaxed ${
                  message.role === "user" ? "ml-5 bg-cobalt text-white shadow-block-sm" : "mr-5 bg-mist"
                }`}
              >
                <span className={`mb-1 block text-[10px] font-bold ${message.role === "user" ? "text-white/75" : "text-navy/60"}`}>
                  {message.role === "user" ? "You" : "Deploy.AI"}
                </span>
                <p className="whitespace-pre-wrap break-words">{message.content}</p>
              </div>
            ))}
            {aiLoading && (
              <div className="mr-5 border-2 border-navy bg-mist p-2.5 text-xs" role="status">
                <span className="mb-1 block text-[10px] font-bold text-navy/60">Deploy.AI</span>
                <p className="flex items-center gap-2 font-medium">
                  <span className="h-3 w-3 animate-spin border-2 border-cobalt border-t-transparent" aria-hidden="true" />
                  {aiStatus || "Applying your change…"}
                </p>
                {aiStreamed > 0 && (
                  <p className="mt-1 text-[11px] text-navy/60">{aiStreamed.toLocaleString("en-IN")} characters written</p>
                )}
              </div>
            )}
            {aiLoading && aiStreamed > 0 && (
              <span className="inline-block h-3 w-1.5 animate-caret bg-navy" aria-hidden="true" />
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={handleAsk} className="shrink-0 border-t-2 border-navy p-3">
            <label htmlFor="ai-edit-prompt" className="sr-only">
              Describe the change
            </label>
            <textarea
              id="ai-edit-prompt"
              rows={2}
              maxLength={MAX_PROMPT}
              value={editPrompt}
              onChange={(event) => {
                setEditPrompt(event.target.value);
                if (aiError) setAiError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              disabled={readOnly || aiLoading}
              placeholder={readOnly ? "Read-only sample" : "e.g. Switch colours to navy and yellow"}
              className="w-full resize-none border-2 border-navy bg-paper p-2 text-xs leading-relaxed placeholder:text-navy/40 disabled:bg-mist"
            />
            {aiError && (
              <p role="alert" className="mt-2 border-2 border-navy bg-danger-soft px-2.5 py-2 text-xs font-medium text-danger">
                {aiError}
              </p>
            )}
            {!readOnly && notEnoughForEdit && (
              <p className="mt-2 text-xs text-navy/70">
                You need {CREDIT_COSTS.edit} credits for an AI edit.{" "}
                <Link to="/upgrade" className="font-bold text-cobalt underline underline-offset-2">
                  Get credits
                </Link>
              </p>
            )}
            <div className="mt-2 flex gap-2">
              {aiLoading ? (
                <Button type="button" variant="secondary" size="sm" onClick={cancelAi} className="flex-1 py-2">
                  <FaStop size={11} aria-hidden="true" />
                  Stop · refunds credits
                </Button>
              ) : (
                <Button
                  type="submit"
                  size="sm"
                  disabled={readOnly || notEnoughForEdit || !editPrompt.trim()}
                  className="flex-1 py-2 shadow-block-sm"
                >
                  <FaPaperPlane size={11} aria-hidden="true" />
                  Apply change · {CREDIT_COSTS.edit} credits
                </Button>
              )}
            </div>
          </form>
        </aside>

        <SplitHandle
          label="Resize AI edits panel"
          onStart={startChatResize}
          onKeyResize={(delta) => setChatWidth((width) => clamp(width + delta, CHAT_MIN, CHAT_MAX))}
        />

        <section
          className={`${
            mobileView === "code" ? "flex" : "hidden"
          } min-h-0 min-w-0 flex-1 flex-col border-r-2 border-navy lg:flex`}
          aria-label="Code editor"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-navy bg-navy px-3 py-1.5 text-xs font-bold text-white">
            <span>index.html</span>
            <span className="text-[11px] font-medium text-white/65">
              {code.length.toLocaleString("en-IN")} characters{readOnly || aiLoading ? " · read-only" : ""}
            </span>
          </div>
          <div className="min-h-0 flex-1">
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center bg-paper text-sm font-medium text-navy/65" role="status">
                  Loading code editor…
                </div>
              }
            >
              <MonacoEditor
                height="100%"
                language="html"
                theme="vs"
                value={code}
                onChange={(value) => {
                  setCode(value ?? "");
                  if (lastEdit) setLastEdit(null);
                }}
                loading={
                  <div className="flex h-full items-center justify-center bg-paper text-sm font-medium text-navy/65" role="status">
                    Loading code editor…
                  </div>
                }
                options={{
                  readOnly: readOnly || aiLoading,
                  domReadOnly: readOnly || aiLoading,
                  wordWrap: "on",
                  minimap: { enabled: false },
                  fontSize: 13,
                  tabSize: 2,
                  automaticLayout: true,
                  scrollBeyondLastLine: false,
                  padding: { top: 12 },
                  renderLineHighlight: "all",
                }}
              />
            </Suspense>
          </div>
        </section>

        <SplitHandle
          label="Resize preview panel"
          onStart={startPreviewResize}
          onKeyResize={(delta) => setPreviewPct((pct) => clamp(pct - delta / 10, PREVIEW_MIN, PREVIEW_MAX))}
        />

        <section
          style={{ "--preview-pct": `${previewPct}%` }}
          className={`${
            mobileView === "preview" ? "flex" : "hidden"
          } min-h-0 w-full min-w-0 flex-col border-r-2 border-navy bg-mist lg:flex lg:w-[var(--preview-pct)] lg:min-w-[300px] lg:max-w-[720px] lg:flex-none`}
          aria-label="Live preview"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-navy bg-paper px-3 py-1.5">
            <span className="text-xs font-bold">Live preview</span>
            <div className="flex items-center gap-1" role="group" aria-label="Preview width">
              {[
                { id: "desktop", label: "Desktop" },
                { id: "tablet", label: "Tablet" },
                { id: "mobile", label: "Mobile" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={device === item.id}
                  onClick={() => setDevice(item.id)}
                  className={`border-2 px-2 py-1 text-[11px] font-bold ${
                    device === item.id
                      ? "border-navy bg-navy text-white"
                      : "border-transparent hover:border-navy hover:bg-mist"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-auto p-3">
            <div className="mx-auto h-full" style={{ width: previewWidth, maxWidth: "100%" }}>
              <SandboxFrame
                html={code}
                title={`Live preview of ${title}`}
                className="h-full min-h-[420px] w-full border-2 border-navy bg-paper shadow-block"
              />
            </div>
          </div>
        </section>
      </div>

      {lastEdit && !readOnly && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t-2 border-navy bg-signal px-4 py-2 text-xs">
          <p className="font-medium">The last AI edit was applied and saved. Review the diff or undo it to return to the previous version.</p>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={handleReviewAiEdit} disabled={saving || aiLoading}>
              <FaCodeCompare size={11} aria-hidden="true" />
              Review diff
            </Button>
            <Button variant="secondary" size="sm" onClick={handleUndoAi} disabled={saving || aiLoading}>
              <FaRotateLeft size={11} aria-hidden="true" />
              {saving ? "Reverting…" : "Undo AI edit"}
            </Button>
            <button
              type="button"
              onClick={() => setLastEdit(null)}
              className="border-2 border-transparent px-2 py-1.5 text-xs font-bold hover:border-navy"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <Dialog
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Version history"
        description="Versions are saved automatically when you save or apply an AI edit. The latest 20 are kept."
        size="lg"
      >
        {versionsLoading ? (
          <p className="text-sm text-navy/70" role="status">
            Loading versions…
          </p>
        ) : versionsError ? (
          <div className="space-y-3">
            <p role="alert" className="border-2 border-navy bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
              {versionsError}
            </p>
            <Button variant="secondary" size="sm" onClick={loadVersions}>
              Try again
            </Button>
          </div>
        ) : versions.length === 0 ? (
          <p className="border-2 border-dashed border-navy/40 p-4 text-sm text-navy/70">
            No versions yet. Save the page or apply an AI edit and it will appear here.
          </p>
        ) : (
          <ul className="space-y-2">
            {versions.map((version, index) => (
              <li key={version._id} className="flex flex-wrap items-center gap-2 border-2 border-navy bg-paper p-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
                    <span className="min-w-0 break-words">{version.note || "Saved version"}</span>
                    {index === 0 && (
                      <span className="shrink-0 border-2 border-navy bg-signal px-1.5 py-0.5 text-[10px] font-bold">Newest</span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-navy/60">
                    {relativeTime(version.createdAt)} · {formatDate(version.createdAt)} · {formatBytes(version.size)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button variant="secondary" size="sm" onClick={() => handleCompareVersion(version)}>
                    <FaCodeCompare size={11} aria-hidden="true" />
                    Compare
                  </Button>
                  {!readOnly && (
                    <Button
                      size="sm"
                      onClick={() => handleRestoreVersion(version._id)}
                      disabled={Boolean(restoringId)}
                      className="shadow-block-sm"
                    >
                      {restoringId === version._id ? "Restoring…" : "Restore"}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Dialog>

      <Dialog
        open={Boolean(diffView)}
        onClose={() => setDiffView(null)}
        title={diffView ? `Compare — ${diffView.title}` : "Compare"}
        description={diffView ? `${diffView.beforeLabel} (removed) → ${diffView.afterLabel} (added)` : ""}
        size="lg"
        footer={
          diffView ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setDiffView(null)}>
                Close
              </Button>
              {diffView.source === "version" && diffView.versionId && !readOnly && !diffIsEmpty && (
                <Button
                  size="sm"
                  onClick={() => handleRestoreVersion(diffView.versionId)}
                  disabled={Boolean(restoringId)}
                  className="shadow-block-sm"
                >
                  {restoringId === diffView.versionId ? "Restoring…" : "Restore this version"}
                </Button>
              )}
              {diffView.source === "ai" && lastEdit && !readOnly && (
                <Button
                  size="sm"
                  onClick={async () => {
                    setDiffView(null);
                    await handleUndoAi();
                  }}
                  disabled={saving || aiLoading}
                  className="shadow-block-sm"
                >
                  Undo AI edit
                </Button>
              )}
            </>
          ) : null
        }
      >
        {diffView && <DiffView before={diffView.before} after={diffView.after} />}
      </Dialog>

      <Dialog
        open={fullPreview}
        onClose={() => setFullPreview(false)}
        title={`Preview — ${title}`}
        size="lg"
        description="Rendered in a sandboxed frame exactly as visitors will see it."
      >
        <SandboxFrame html={code} title="Full preview" className="h-[68dvh] w-full border-2 border-navy bg-paper" />
      </Dialog>
    </div>
  );
}

export default function WebEditor() {
  const { id } = useParams();
  return <EditorSession key={id} id={id} />;
}
