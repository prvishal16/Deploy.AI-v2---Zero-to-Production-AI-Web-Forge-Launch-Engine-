import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { AiOutlinePlus } from "react-icons/ai";
import {
  FaArrowUpRightFromSquare,
  FaCopy,
  FaMagnifyingGlass,
  FaPen,
  FaRegClone,
  FaRegTrashCan,
  FaCode,
  FaXmark,
} from "react-icons/fa6";
import SiteHeader from "../components/SiteHeader.jsx";
import Button from "../components/ui/Button.jsx";
import Dialog from "../components/ui/Dialog.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import SandboxFrame from "../components/ui/SandboxFrame.jsx";
import Skeleton, { SkeletonText } from "../components/ui/Skeleton.jsx";
import { TextInput } from "../components/ui/Input.jsx";
import { useToast } from "../components/ui/toastContext.js";
import { getErrorMessage } from "../api.js";
import { CREDIT_COSTS, getPlan } from "../config/plan.js";
import { clearSession } from "../redux/userSlice.js";
import { relativeTime } from "../lib/format.js";
import { useServices } from "../services/mode.jsx";
import { isUnauthorized } from "../services/errors.js";
import Footer from "../components/ui/Footer.jsx";

const SORT_OPTIONS = [
  { id: "updated", label: "Recently updated" },
  { id: "created", label: "Newest first" },
  { id: "title", label: "Name A–Z" },
];

function linkLabel(site) {
  const url = String(site?.deployUrl || "");
  if (url.includes("/p#")) return "Share link (/p)";
  return site?.slug ? `/site/${site.slug}` : "Share link";
}

function SitePreview({ site, interactive = false }) {
  return (
    <div className="relative h-44 overflow-hidden border-b-2 border-navy bg-paper">
      <SandboxFrame
        html={site.latestcode}
        title={`Preview of ${site.title}`}
        tabIndex={-1}
        loading="lazy"
        className={`absolute left-0 top-0 h-[528px] w-[300%] origin-top-left scale-[0.3334] border-0 bg-paper ${
          interactive ? "" : "pointer-events-none"
        }`}
      />
    </div>
  );
}

function SiteCard({
  site,
  variant,
  busy,
  onOpen,
  onPublish,
  onUnpublish,
  onCopy,
  onDuplicate,
  onRename,
  onDelete,
}) {
  const isBusy = (type) => busy?.id === site._id && busy?.type === type;
  const anyBusy = busy?.id === site._id;

  return (
    <article className="flex flex-col border-2 border-navy bg-paper shadow-block">
      <SitePreview site={site} />
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 flex-1 truncate text-base font-bold" title={site.title}>
            {site.title}
          </h3>
          {site.seeded ? (
            <span className="shrink-0 border-2 border-navy bg-mist px-2 py-0.5 text-[11px] font-bold">Sample</span>
          ) : site.deployed ? (
            <span className="shrink-0 border-2 border-navy bg-signal px-2 py-0.5 text-[11px] font-bold">Published</span>
          ) : (
            <span className="shrink-0 border-2 border-navy bg-paper px-2 py-0.5 text-[11px] font-bold">Draft</span>
          )}
        </div>
        <p className="mt-1 text-xs text-navy/65">
          {site.seeded ? "Read-only sample project" : `Updated ${relativeTime(site.updatedAt || site.createdAt)}`}
        </p>

        {site.deployed && site.slug && (
          <div className="mt-3 flex items-center gap-2 border-2 border-navy bg-mist px-2 py-1.5">
            <span className="min-w-0 flex-1 truncate text-xs font-medium" title={site.deployUrl}>
              {linkLabel(site)}
            </span>
            <button
              type="button"
              onClick={() => onCopy(site)}
              className="shrink-0 p-1 text-navy hover:bg-paper"
              aria-label={`Copy link for ${site.title}`}
              title="Copy link"
            >
              <FaCopy size={12} aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() => onOpen(site)}
            disabled={isBusy("deploy")}
            className="shadow-block-sm"
          >
            <FaCode size={12} aria-hidden="true" />
            {site.seeded ? "View sample" : "Open editor"}
          </Button>

          {variant === "mine" && !site.deployed && (
            <Button variant="secondary" size="sm" onClick={() => onPublish(site)} disabled={anyBusy}>
              {isBusy("deploy") ? "Publishing…" : "Publish"}
            </Button>
          )}

          {site.deployed && site.deployUrl && (
            <>
              <Button variant="secondary" size="sm" href={site.deployUrl} target="_blank" rel="noreferrer">
                <FaArrowUpRightFromSquare size={11} aria-hidden="true" />
                Live link
              </Button>
              {variant === "mine" && (
                <Button variant="secondary" size="sm" onClick={() => onUnpublish(site)} disabled={anyBusy}>
                  {isBusy("unpublish") ? "Turning off…" : "Unpublish"}
                </Button>
              )}
            </>
          )}

          {variant === "mine" && (
            <>
              <Button variant="secondary" size="sm" onClick={() => onDuplicate(site)} disabled={anyBusy}>
                <FaRegClone size={11} aria-hidden="true" />
                {isBusy("duplicate") ? "Copying…" : "Duplicate"}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => onRename(site)} disabled={anyBusy}>
                <FaPen size={11} aria-hidden="true" />
                Rename
              </Button>
              <Button variant="danger" size="sm" onClick={() => onDelete(site)} disabled={anyBusy}>
                <FaRegTrashCan size={12} aria-hidden="true" />
                Delete
              </Button>
            </>
          )}

          {variant === "samples" && (
            <Button variant="secondary" size="sm" onClick={() => onDuplicate(site)} disabled={anyBusy}>
              <FaRegClone size={11} aria-hidden="true" />
              {isBusy("duplicate") ? "Copying…" : "Duplicate to edit"}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

function Dashbord() {
  const user = useSelector((state) => state.user.userData);
  const services = useServices();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const toast = useToast();

  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState(user?.isTestAccount ? "samples" : "mine");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("updated");
  const [busy, setBusy] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameError, setRenameError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    document.title = "Dashboard — Deploy.AI";
  }, []);

  const loadSites = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await services.sites.list();
      setSites(res.websites || []);
    } catch (error) {
      if (isUnauthorized(error)) {
        dispatch(clearSession());
        return;
      }
      setLoadError(getErrorMessage(error, "Could not load your websites."));
    } finally {
      setLoading(false);
    }
  }, [dispatch, services]);

  useEffect(() => {
    loadSites();
  }, [loadSites]);

  const patchSite = (id, patch) => {
    setSites((prev) => prev.map((site) => (site._id === id ? { ...site, ...patch } : site)));
  };

  const runSiteAction = async (site, type, work) => {
    if (busy) return;
    setBusy({ id: site._id, type });
    try {
      await work();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const handlePublish = (site) =>
    runSiteAction(site, "deploy", async () => {
      const res = await services.sites.deploy(site._id);
      patchSite(site._id, {
        deployed: true,
        deployUrl: res.url,
        slug: res.slug,
        publishedAt: res.publishedAt,
      });
      toast.success("Published. Your shareable link is ready.");
    });

  const handleUnpublish = (site) =>
    runSiteAction(site, "unpublish", async () => {
      await services.sites.unpublish(site._id);
      patchSite(site._id, { deployed: false });
      toast.success("Link turned off. You can publish again any time.");
    });

  const handleDuplicate = (site) =>
    runSiteAction(site, "duplicate", async () => {
      const res = await services.sites.duplicate(site._id);
      setSites((prev) => [res.website, ...prev]);
      toast.success(site.seeded ? "Editable copy created in My sites." : "Copy created as a draft.");
    });

  const handleCopy = async (site) => {
    const link = site.deployUrl || `${window.location.origin}/site/${site.slug}`;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied.");
    } catch {
      toast.error(`Could not copy automatically. The link is ${link}`);
    }
  };

  const openRename = (site) => {
    setRenameTarget(site);
    setRenameValue(site.title);
    setRenameError("");
  };

  const closeRename = () => {
    if (busy) return;
    setRenameTarget(null);
    setRenameError("");
  };

  const handleRenameSubmit = async (event) => {
    event.preventDefault();
    if (!renameTarget || busy) return;
    const title = renameValue.trim();
    if (!title) {
      setRenameError("Enter a name for this site.");
      return;
    }
    setBusy({ id: renameTarget._id, type: "rename" });
    try {
      await services.sites.update(renameTarget._id, { title });
      patchSite(renameTarget._id, { title });
      setRenameTarget(null);
      toast.success("Site renamed.");
    } catch (error) {
      setRenameError(getErrorMessage(error, "Could not rename the site."));
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget || busy) return;
    const target = deleteTarget;
    setBusy({ id: target._id, type: "delete" });
    try {
      await services.sites.remove(target._id);
      setSites((prev) => prev.filter((site) => site._id !== target._id));
      setDeleteTarget(null);
      toast.success("Site deleted.");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not delete the site."));
    } finally {
      setBusy(null);
    }
  };

  const mySites = useMemo(() => sites.filter((site) => !site.seeded), [sites]);
  const sampleSites = useMemo(() => sites.filter((site) => site.seeded), [sites]);

  const visibleSites = useMemo(() => {
    const source = tab === "mine" ? mySites : sampleSites;
    const needle = query.trim().toLowerCase();
    const filtered = needle ? source.filter((site) => String(site.title || "").toLowerCase().includes(needle)) : source;
    const sorted = [...filtered];
    if (sort === "title") {
      sorted.sort((a, b) => String(a.title || "").localeCompare(String(b.title || "")));
    } else if (sort === "created") {
      sorted.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    } else {
      sorted.sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
    }
    return sorted;
  }, [tab, mySites, sampleSites, query, sort]);

  const plan = getPlan(user?.plan);
  const firstName = String(user?.name || "").trim().split(/\s+/)[0] || "there";
  const sourceList = tab === "mine" ? mySites : sampleSites;
  const showControls = !loading && !loadError && sourceList.length > 0;

  const cardHandlers = {
    busy,
    onOpen: (site) => navigate(`/editor/${site._id}`),
    onPublish: handlePublish,
    onUnpublish: handleUnpublish,
    onCopy: handleCopy,
    onDuplicate: handleDuplicate,
    onRename: openRename,
    onDelete: (site) => setDeleteTarget(site),
  };

  const tabClass = (id) =>
    `-mb-0.5 border-2 border-b-0 px-4 py-2.5 text-sm font-bold ${
      tab === id ? "border-navy bg-paper" : "border-transparent text-navy/65 hover:bg-paper/60"
    }`;

  return (
    <div className="min-h-dvh bg-mist text-navy">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-navy/60">Dashboard</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Welcome back, {firstName}</h1>
            <p className="mt-2 max-w-xl text-sm text-navy/70">
              {mySites.length === 0
                ? "Describe a site once and it lands here, ready to refine and publish."
                : "Open a site to refine it, or publish a draft to get a shareable link."}
            </p>
          </div>
          <Button to="/generate" size="lg" className="text-sm">
            <AiOutlinePlus size={16} aria-hidden="true" />
            New site · {CREDIT_COSTS.generate} credits
          </Button>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="border-2 border-navy bg-paper p-4 shadow-block-sm">
            <dt className="text-xs font-semibold text-navy/60">Credits left</dt>
            <dd className="mt-1 text-2xl font-extrabold">{user?.credit ?? 0}</dd>
          </div>
          <div className="border-2 border-navy bg-paper p-4 shadow-block-sm">
            <dt className="text-xs font-semibold text-navy/60">Plan</dt>
            <dd className="mt-1 flex items-center gap-2 text-2xl font-extrabold">
              {plan.name}
              {user?.plan === "free" && (
                <Button to="/upgrade" variant="secondary" size="sm">
                  Upgrade
                </Button>
              )}
            </dd>
          </div>
          <div className="col-span-2 border-2 border-navy bg-paper p-4 shadow-block-sm sm:col-span-1">
            <dt className="text-xs font-semibold text-navy/60">My sites</dt>
            <dd className="mt-1 text-2xl font-extrabold">{mySites.length}</dd>
          </div>
        </dl>

        <div className="mt-8 flex gap-2 border-b-2 border-navy" role="tablist" aria-label="Dashboard sections">
          <button
            type="button"
            role="tab"
            id="tab-mine"
            aria-selected={tab === "mine"}
            aria-controls="panel-mine"
            onClick={() => setTab("mine")}
            className={tabClass("mine")}
          >
            My sites <span className="ml-1 text-xs font-semibold text-navy/60">({mySites.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-samples"
            aria-selected={tab === "samples"}
            aria-controls="panel-samples"
            onClick={() => setTab("samples")}
            className={tabClass("samples")}
          >
            Templates and examples <span className="ml-1 text-xs font-semibold text-navy/60">({sampleSites.length})</span>
          </button>
        </div>

        {showControls && (
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:max-w-sm">
              <label htmlFor="site-search" className="sr-only">
                Search {tab === "mine" ? "my sites" : "templates and examples"}
              </label>
              <FaMagnifyingGlass
                size={13}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy/50"
              />
              <input
                id="site-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={tab === "mine" ? "Search my sites…" : "Search samples…"}
                className="h-10 w-full border-2 border-navy bg-paper pl-9 pr-9 text-sm placeholder:text-navy/45"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-navy/70 hover:bg-mist hover:text-navy"
                  aria-label="Clear search"
                >
                  <FaXmark size={12} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="site-sort" className="text-xs font-bold text-navy/70">
                Sort
              </label>
              <select
                id="site-sort"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className="h-10 border-2 border-navy bg-paper px-2.5 text-sm font-semibold"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {tab === "mine" && (
          <section id="panel-mine" role="tabpanel" aria-labelledby="tab-mine" className="pt-6">
            {loading ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="border-2 border-navy bg-paper shadow-block">
                    <Skeleton className="h-44 w-full border-b-2 border-navy" />
                    <div className="space-y-3 p-4">
                      <Skeleton className="h-5 w-2/3" />
                      <Skeleton className="h-3 w-1/3" />
                      <SkeletonText lines={2} />
                    </div>
                  </div>
                ))}
              </div>
            ) : loadError ? (
              <div role="alert" className="border-2 border-navy bg-paper p-6 shadow-block">
                <h2 className="text-lg font-bold">We could not load your sites</h2>
                <p className="mt-1 text-sm text-navy/70">{loadError}</p>
                <Button onClick={loadSites} className="mt-4">
                  Try again
                </Button>
              </div>
            ) : mySites.length === 0 ? (
              <EmptyState
                title="No sites yet"
                description={`Describe the site you need — a portfolio, a menu, a landing page — and Deploy.AI builds the full, fully responsive website for you. Generating costs ${CREDIT_COSTS.generate} credits.`}
                action={
                  <Button to="/generate" size="lg">
                    Generate your first site
                  </Button>
                }
                secondaryAction={
                  <Button variant="secondary" size="lg" onClick={() => setTab("samples")}>
                    Browse samples
                  </Button>
                }
              />
            ) : visibleSites.length === 0 ? (
              <EmptyState
                title="No sites match your search"
                description={`Nothing titled “${query.trim()}” is in My sites. Try a different word or clear the search.`}
                action={
                  <Button variant="secondary" onClick={() => setQuery("")}>
                    Clear search
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {visibleSites.map((site) => (
                  <SiteCard key={site._id} site={site} variant="mine" {...cardHandlers} />
                ))}
              </div>
            )}
          </section>
        )}

        {tab === "samples" && (
          <section id="panel-samples" role="tabpanel" aria-labelledby="tab-samples" className="pt-6">
            <p className="mb-4 max-w-2xl text-sm text-navy/70">
              Sample projects are read-only references. Open one to inspect its code and preview without changing it, or duplicate it to get an editable draft in My sites.
            </p>
            {loading ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="border-2 border-navy bg-paper shadow-block">
                    <Skeleton className="h-44 w-full border-b-2 border-navy" />
                    <div className="space-y-3 p-4">
                      <Skeleton className="h-5 w-2/3" />
                      <Skeleton className="h-3 w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            ) : sampleSites.length === 0 ? (
              <EmptyState
                title="No sample projects yet"
                description="Free samples are being prepared. When they are added to your account you will find them here, clearly labelled Sample — your own sites always stay in My sites."
                action={
                  <Button to="/generate" size="lg">
                    Generate your own site
                  </Button>
                }
              />
            ) : visibleSites.length === 0 ? (
              <EmptyState
                title="No samples match your search"
                description={`Nothing titled “${query.trim()}” is in the samples list.`}
                action={
                  <Button variant="secondary" onClick={() => setQuery("")}>
                    Clear search
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {visibleSites.map((site) => (
                  <SiteCard key={site._id} site={site} variant="samples" {...cardHandlers} />
                ))}
              </div>
            )}
          </section>
        )}
      </main>
      <Footer />

      <Dialog
        open={Boolean(renameTarget)}
        onClose={closeRename}
        title="Rename site"
        description="Use a short name you will recognise in your dashboard."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={closeRename} disabled={Boolean(busy)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="rename-site-form"
              size="sm"
              className="shadow-block-sm"
              disabled={Boolean(busy) || !renameValue.trim()}
            >
              {busy?.type === "rename" ? "Saving…" : "Save name"}
            </Button>
          </>
        }
      >
        <form id="rename-site-form" onSubmit={handleRenameSubmit} noValidate>
          <TextInput
            id="rename-title"
            label="Site name"
            value={renameValue}
            onChange={(event) => {
              setRenameValue(event.target.value);
              if (renameError) setRenameError("");
            }}
            maxLength={80}
            autoComplete="off"
            error={renameError}
            hint={`${renameValue.length}/80 characters`}
          />
        </form>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!busy) setDeleteTarget(null);
        }}
        title="Delete this site?"
        description={
          deleteTarget
            ? `“${deleteTarget.title}” and its version history will be removed permanently.${deleteTarget.deployed ? " Its published link stops working immediately." : ""}`
            : ""
        }
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setDeleteTarget(null)} disabled={Boolean(busy)}>
              Keep site
            </Button>
            <Button variant="dangerSolid" size="sm" onClick={handleDeleteConfirm} disabled={Boolean(busy)}>
              {busy?.type === "delete" ? "Deleting…" : "Delete permanently"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-navy/75">This cannot be undone. If you only want to take the site offline, use Unpublish instead.</p>
      </Dialog>
    </div>
  );
}

export default Dashbord;
