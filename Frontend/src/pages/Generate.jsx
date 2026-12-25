import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FaArrowRight, FaRegLightbulb, FaStop } from "react-icons/fa6";
import SiteHeader from "../components/SiteHeader.jsx";
import Footer from "../components/ui/Footer.jsx";
import { useToast } from "../components/ui/toastContext.js";
import { getErrorMessage, isAbortError } from "../api.js";
import { useServices } from "../services/mode.jsx";
import { CREDIT_COSTS, TEST_ACCOUNT_LIMITS } from "../config/plan.js";
import { updateUser } from "../redux/userSlice.js";

const MAX_PROMPT = 2000;

const STYLES = [
  { id: "", label: "Let the AI choose", hint: "No extra visual direction — the AI picks what suits the brief." },
  { id: "bold", label: "Bold", hint: "High contrast, strong typographic scale, saturated accent colour." },
  { id: "minimal", label: "Minimal", hint: "Generous whitespace, restrained neutral palette, one accent." },
  { id: "playful", label: "Playful", hint: "Rounded shapes, lively colours, warm and friendly copy." },
  { id: "editorial", label: "Editorial", hint: "Magazine-style grid, large serif headlines, strong imagery." },
  { id: "dark", label: "Dark", hint: "Deep charcoal background with crisp, bright accents." },
];

const EXAMPLES = [
  "A landing page for a neighbourhood coffee roastery with the menu, opening hours and a contact form",
  "A portfolio for an independent photographer with gallery filters and an about section",
  "A one-page site for a weekend yoga studio with a class schedule and pricing",
  "A product launch page for a mechanical keyboard with a feature grid and pre-order form",
];

const btnPrimary =
  "inline-flex items-center justify-center gap-2 border-2 border-navy bg-cobalt px-4 py-2.5 text-sm font-bold text-white shadow-block transition-transform hover:bg-cobalt-deep active:translate-x-0.5 active:translate-y-0.5 active:shadow-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt disabled:cursor-not-allowed disabled:opacity-55 disabled:active:translate-x-0 disabled:active:translate-y-0 disabled:active:shadow-block";
const btnSecondary =
  "inline-flex items-center justify-center gap-2 border-2 border-navy bg-white px-4 py-2.5 text-sm font-bold text-navy transition-colors hover:bg-mist focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt disabled:cursor-not-allowed disabled:opacity-55";

function Generate() {
  const user = useSelector((state) => state.user.userData);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const services = useServices();
  const [searchParams] = useSearchParams();

  const [prompt, setPrompt] = useState(() => (searchParams.get("prompt") || "").slice(0, MAX_PROMPT));
  const [style, setStyle] = useState("");
  const [error, setError] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [partialCode, setPartialCode] = useState("");

  const abortRef = useRef(null);
  const mountedRef = useRef(true);
  const outputRef = useRef(null);

  useEffect(() => {
    document.title = "Generate a site — Deploy.AI";
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (streaming && outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [partialCode, streaming]);

  const refreshSession = async () => {
    try {
      const res = await services.auth.me();
      if (res?.user && mountedRef.current) dispatch(updateUser(res.user));
    } catch {
      // Balance will refresh on the next page load.
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleGenerate = async (event) => {
    event?.preventDefault();
    if (streaming) return;
    const trimmed = prompt.trim();
    setError("");
    setErrorCode("");
    if (trimmed.length === 0) {
      setError("Describe the website you want to build.");
      return;
    }
    if (trimmed.length < 4) {
      setError("Tell us a little more — a few words about the site and who it is for.");
      return;
    }
    if (trimmed.length > MAX_PROMPT) {
      setError(`Keep the description under ${MAX_PROMPT} characters.`);
      return;
    }
    if ((user?.credit ?? 0) < CREDIT_COSTS.generate) {
      setError(`You need ${CREDIT_COSTS.generate} credits to generate a site.`);
      setErrorCode("INSUFFICIENT_CREDITS");
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);
    setStatusMessage("Warming up the generator…");
    setPartialCode("");
    setError("");

    let donePayload = null;
    let streamError = null;
    let httpError = null;

    try {
      await services.ai.generate({
        prompt: trimmed,
        style: style || undefined,
        signal: controller.signal,
        onEvent: (event, data) => {
          if (!mountedRef.current) return;
          if (event === "status") {
            setStatusMessage(data?.message || "Writing your website…");
          } else if (event === "delta") {
            if (typeof data?.text === "string") setPartialCode((prev) => prev + data.text);
          } else if (event === "done") {
            donePayload = data;
          } else if (event === "error") {
            streamError = data;
          }
        },
      });
    } catch (err) {
      if (isAbortError(err)) {
        // Cancelled by the user or by leaving the page; the server refunds the credits.
      } else if (err?.status === 401) {
        setError("Your session expired. Sign in again to continue.");
        setErrorCode("UNAUTHENTICATED");
      } else if (err?.status) {
        httpError = { message: err.message, code: err.code || "", status: err.status };
      } else {
        httpError = { message: getErrorMessage(err, "Could not reach the server. Please try again."), code: err?.code || "", status: 0 };
      }
    }

    if (!mountedRef.current) return;
    abortRef.current = null;
    setStreaming(false);
    setStatusMessage("");

    if (donePayload) {
      dispatch(updateUser({ credit: donePayload.remainingCredit }));
      toast.success("Site generated. Opening the editor…");
      navigate(`/editor/${donePayload.websiteId}`, { replace: true, state: { justGenerated: true } });
      return;
    }

    if (streamError) {
      if (typeof streamError.remainingCredit === "number") {
        dispatch(updateUser({ credit: streamError.remainingCredit }));
      }
      if (streamError.code === "CANCELLED") {
        setError("Generation cancelled. Your credits were refunded.");
        setErrorCode("CANCELLED");
      } else {
        setError(streamError.message || "Generation failed. Your credits were refunded.");
        setErrorCode(streamError.code || "GENERATION_FAILED");
      }
      setPartialCode("");
      return;
    }

    if (httpError) {
      setError(httpError.message);
      setErrorCode(httpError.code);
      setPartialCode("");
      if (httpError.status === 401) {
        setErrorCode("UNAUTHENTICATED");
      }
      return;
    }

    if (controller.signal.aborted) {
      setError("Generation cancelled. Your credits were refunded.");
      setErrorCode("CANCELLED");
      await refreshSession();
    }
  };

  const activeStyle = STYLES.find((item) => item.id === style) || STYLES[0];
  const credits = user?.credit ?? 0;
  const notEnough = credits < CREDIT_COSTS.generate;
  const remainingChars = MAX_PROMPT - prompt.length;

  return (
    <div className="flex min-h-dvh flex-col bg-mist text-navy">
      <SiteHeader />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <p className="text-xs font-semibold text-navy/60">Generate</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Describe the site you want</h1>
        <p className="mt-2 max-w-2xl text-sm text-navy/70">
          Say what the site is for, who it serves and what it must include. Deploy.AI builds a complete, fully responsive website, ready to refine in the editor.
        </p>

        {user?.isTestAccount && (
          <p className="mt-5 border-2 border-navy bg-signal px-4 py-3 text-sm font-medium">
            Shared test account: up to {TEST_ACCOUNT_LIMITS.perAccountPerDay} AI requests per day on this account ({TEST_ACCOUNT_LIMITS.perIpPerDay} per network). Publishing and payments are off for test accounts.
          </p>
        )}

        <form onSubmit={handleGenerate} className="mt-6 border-2 border-navy bg-white p-5 shadow-block-lg sm:p-7" noValidate>
          <label htmlFor="generate-prompt" className="block text-sm font-bold">
            What should the site be?
          </label>
          <textarea
            id="generate-prompt"
            value={prompt}
            onChange={(event) => {
              setPrompt(event.target.value.slice(0, MAX_PROMPT));
              if (error) {
                setError("");
                setErrorCode("");
              }
            }}
            rows={6}
            maxLength={MAX_PROMPT}
            disabled={streaming}
            placeholder="Example: A landing page for a family-run bike repair shop in Pune, with services, prices, customer reviews and a booking form."
            className="mt-2 w-full resize-y border-2 border-navy bg-white p-3 text-sm leading-relaxed outline-none placeholder:text-navy/40 focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2 disabled:bg-mist"
            aria-describedby="generate-prompt-help"
          />
          <div id="generate-prompt-help" className="mt-1.5 flex items-center justify-between gap-3 text-xs text-navy/65">
            <span>Be specific about sections, tone and the call to action.</span>
            <span className={remainingChars < 100 ? "font-bold text-danger" : ""}>{prompt.length}/{MAX_PROMPT}</span>
          </div>

          <fieldset className="mt-6" disabled={streaming}>
            <legend className="text-sm font-bold">Visual direction</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {STYLES.map((item) => (
                <label key={item.id || "any"} className="cursor-pointer">
                  <input
                    type="radio"
                    name="visual-style"
                    value={item.id}
                    checked={style === item.id}
                    onChange={() => setStyle(item.id)}
                    className="peer sr-only"
                  />
                  <span className="block border-2 border-navy bg-white px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-mist peer-checked:bg-navy peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-cobalt peer-disabled:cursor-not-allowed peer-disabled:opacity-60">
                    {item.label}
                  </span>
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-navy/65">{activeStyle.hint}</p>
          </fieldset>

          <div className="mt-6">
            <p className="flex items-center gap-1.5 text-sm font-bold">
              <FaRegLightbulb size={13} aria-hidden="true" />
              Need a starting point?
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  disabled={streaming}
                  onClick={() => {
                    setPrompt(example);
                    if (error) {
                      setError("");
                      setErrorCode("");
                    }
                  }}
                  className="border-2 border-navy/30 bg-mist px-2.5 py-1.5 text-left text-xs font-medium transition-colors hover:border-navy hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>

          {notEnough && (
            <div className="mt-6 border-2 border-navy bg-signal/40 px-4 py-3 text-sm">
              <p className="font-bold">You need {CREDIT_COSTS.generate} credits to generate a site — you have {credits}.</p>
              <Link to="/upgrade" className="mt-1 inline-block font-bold text-cobalt underline underline-offset-2">
                Get more credits
              </Link>
            </div>
          )}

          {error && (
            <div role="alert" className="mt-6 border-2 border-navy bg-danger-soft px-4 py-3 text-sm">
              <p className="font-medium">{error}</p>
              <div className="mt-2 flex flex-wrap gap-3 text-xs font-bold">
                {(errorCode === "INSUFFICIENT_CREDITS" || notEnough) && (
                  <Link to="/upgrade" className="text-cobalt underline underline-offset-2">
                    See upgrade options
                  </Link>
                )}
                {errorCode === "UNAUTHENTICATED" && (
                  <Link to="/login" className="text-cobalt underline underline-offset-2">
                    Sign in again
                  </Link>
                )}
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={streaming || notEnough} className={btnPrimary}>
              {streaming ? "Generating…" : `Generate site · ${CREDIT_COSTS.generate} credits`}
              {!streaming && <FaArrowRight size={12} aria-hidden="true" />}
            </button>
            {streaming && (
              <button type="button" onClick={handleCancel} className={btnSecondary}>
                <FaStop size={12} aria-hidden="true" />
                Cancel
              </button>
            )}
            <p className="text-xs text-navy/65">
              {CREDIT_COSTS.generate} credits are charged when generation starts and refunded automatically if it fails or is cancelled. You have {credits}.
            </p>
          </div>
        </form>

        {streaming && (
          <section
            aria-live="polite"
            aria-label="Generation progress"
            className="mt-6 border-2 border-navy bg-navy p-4 text-white shadow-[8px_8px_0_0_var(--color-cobalt)] sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-sm font-bold">
                <span className="h-3.5 w-3.5 animate-spin border-2 border-signal border-t-transparent" aria-hidden="true" />
                {statusMessage || "Writing your website…"}
              </p>
              <p className="text-xs text-white/70">{partialCode.length.toLocaleString("en-IN")} characters received</p>
            </div>
            <p className="mt-2 text-xs text-white/65">
              Keep this tab open. You can cancel at any time — credits are refunded when a run stops before the page is finished.
            </p>
            <pre
              ref={outputRef}
              aria-hidden="true"
              className="mt-3 max-h-56 overflow-auto border-2 border-white/20 bg-black/30 p-3 text-[11px] leading-relaxed text-mist"
            >
              {partialCode ? partialCode.slice(-3000) : "<!DOCTYPE html>\n…"}
            </pre>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default Generate;
