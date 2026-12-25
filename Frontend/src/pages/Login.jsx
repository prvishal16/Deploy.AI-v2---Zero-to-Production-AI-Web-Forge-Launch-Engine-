import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { FcGoogle } from "react-icons/fc";
import { TEST_ACCOUNTS, TEST_ACCOUNT_LIMITS, getPlan } from "../config/plan.js";
import { auth, googleAuthAvailable, provider } from "../firebase.jsx";
import { signInWithPopup } from "firebase/auth";
import { setUser, clearSession } from "../redux/userSlice.js";
import { useMode } from "../services/mode.jsx";
import { isUnauthorized } from "../services/errors.js";
import GoogleAuthDialog from "../components/GoogleAuthDialog.jsx";
import Footer from "../components/ui/Footer.jsx";

function safeRedirect(value) {
  if (typeof value === "string" && value.startsWith("/") && !value.startsWith("//")) return value;
  return "/dashbord";
}

const inputClass =
  "h-11 w-full border-2 border-navy bg-white px-3 text-sm outline-none placeholder:text-navy/40 focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Login() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { services, mode } = useMode();
  const status = useSelector((state) => state.user.status);
  const from = safeRedirect(location.state?.from || new URLSearchParams(location.search).get("next"));

  const [formMode, setFormMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);
  const [filledAccount, setFilledAccount] = useState(null);

  const [googleOpen, setGoogleOpen] = useState(false);

  useEffect(() => {
    document.title = "Sign in — Deploy.AI";
  }, []);

  if (status === "authenticated") {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (!email.trim() || !password) {
      setError("Enter your email and password to continue.");
      return;
    }
    if (!EMAIL_RE.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (formMode === "signup" && !name.trim()) {
      setError("Enter your name to continue.");
      return;
    }
    setBusy(formMode);
    try {
      const res =
        formMode === "signup"
          ? await services.auth.register({ name: name.trim(), email: email.trim(), password })
          : await services.auth.login({ email: email.trim(), password });
      dispatch(setUser(res.user));
      navigate(from, { replace: true });
    } catch (err) {
      if (isUnauthorized(err)) {
        dispatch(clearSession());
        setError("Your session expired. Sign in again.");
      } else {
        setError(err?.message || "Sign-in failed. Please try again.");
      }
    } finally {
      setBusy(null);
    }
  };

  const handleGoogle = async () => {
    if (busy) return;
    setError("");
    if (mode === "live") {
      if (!googleAuthAvailable || !auth || !provider) {
        setError("Google sign-in is not configured for this deployment. Use email and password or a test account.");
        return;
      }
      setBusy("google");
      try {
        const result = await signInWithPopup(auth, provider);
        const idToken = await result.user.getIdToken();
        const res = await services.auth.google({ idToken });
        dispatch(setUser(res.user));
        navigate(from, { replace: true });
      } catch (err) {
        const code = err?.code || "";
        if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
          setError("Google sign-in was cancelled.");
        } else {
          setError(err?.message || "Google sign-in failed. Please try again.");
        }
      } finally {
        setBusy(null);
      }
      return;
    }
    setError("");
    setGoogleOpen(true);
  };

  const handleGoogleSignIn = async ({ email: googleEmail, name: googleName }) => {
    const res = await services.auth.google({ email: googleEmail, name: googleName });
    setGoogleOpen(false);
    dispatch(setUser(res.user));
    navigate(from, { replace: true });
  };

  const fillTestAccount = (account) => {
    setEmail(account.email);
    setPassword(account.password);
    setName("");
    setFormMode("signin");
    setFilledAccount(account.id);
    setError("");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-mist text-navy">
      <div className="flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <aside className="flex flex-col justify-between gap-10 bg-navy px-6 py-8 text-white sm:px-10 lg:px-14 lg:py-12">
          <Link to="/" className="inline-flex w-fit items-center gap-2 text-lg font-extrabold tracking-tight">
            <span className="grid h-8 w-8 place-items-center border-2 border-white bg-signal text-navy" aria-hidden="true">
              D
            </span>
            Deploy.AI
          </Link>
          <div className="max-w-lg">
            <p className="mb-3 inline-block border-2 border-white/40 px-2 py-1 text-xs font-semibold tracking-wide text-signal">
              AI-powered website generation
            </p>
            <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
              Zero Prompt to Production Website.
            </h1>
            <p className="mt-4 max-w-md text-base text-white/75">
              Describe your idea — Deploy.AI writes, previews, and launches your fully responsive website in seconds.
            </p>
            <ul className="mt-8 space-y-2 text-sm text-white/85">
              <li className="flex gap-2"><span className="text-signal" aria-hidden="true">✓</span> 100 credits on sign-up — two full sites or one site plus edits</li>
              <li className="flex gap-2"><span className="text-signal" aria-hidden="true">✓</span> 50 credits per generated website, 25 credits per AI edit</li>
              <li className="flex gap-2"><span className="text-signal" aria-hidden="true">✓</span> Version history, code download and one-click publishing</li>
            </ul>
          </div>
          <p className="text-xs text-white/55">
            <Link to="/terms" className="underline underline-offset-2 hover:text-white">Terms</Link>
            <span aria-hidden="true"> — </span>
            <Link to="/privacy" className="underline underline-offset-2 hover:text-white">Privacy</Link>
          </p>
        </aside>

        <main className="flex items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-md border-2 border-navy bg-white p-6 shadow-block-lg sm:p-8">
            <div className="mb-6 flex gap-1" role="tablist" aria-label="Account mode">
              <button
                type="button"
                role="tab"
                aria-selected={formMode === "signin"}
                onClick={() => {
                  setFormMode("signin");
                  setError("");
                }}
                className={`flex-1 border-2 py-2 text-xs font-bold transition-colors ${formMode === "signin" ? "border-navy bg-navy text-white" : "border-transparent text-navy hover:bg-mist"}`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={formMode === "signup"}
                onClick={() => {
                  setFormMode("signup");
                  setError("");
                }}
                className={`flex-1 border-2 py-2 text-xs font-bold transition-colors ${formMode === "signup" ? "border-navy bg-navy text-white" : "border-transparent text-navy hover:bg-mist"}`}
              >
                Create account
              </button>
            </div>
            <h2 className="mb-2 mt-1 text-2xl font-extrabold tracking-tight">
              {formMode === "signup" ? "Create your Deploy.AI account" : "Welcome back"}
            </h2>
            <p className="mb-5 text-sm text-navy/65">
              {formMode === "signup" ? "Free to start — 100 credits included, no card needed." : "Sign in to pick up where you left off."}
            </p>

            <form onSubmit={handleSubmit} noValidate>
              <div className="space-y-4">
                {formMode === "signup" && (
                  <div>
                    <label htmlFor="signup-name" className="mb-1.5 block text-sm font-semibold">
                      Name
                    </label>
                    <input
                      id="signup-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Your name"
                      className={inputClass}
                      required
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold">
                    Email
                  </label>
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="login-password" className="mb-1.5 block text-sm font-semibold">
                    Password
                  </label>
                  <input
                    id="login-password"
                    name="password"
                    type="password"
                    autoComplete={formMode === "signup" ? "new-password" : "current-password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Your password"
                    className={inputClass}
                    required
                  />
                </div>
              </div>

              {error && (
                <p role="alert" className="mt-4 border-2 border-navy bg-danger-soft px-3 py-2 text-sm font-medium">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy !== null}
                className="mt-5 flex h-12 w-full items-center justify-center border-2 border-navy bg-cobalt px-4 text-sm font-bold text-white shadow-block transition-transform hover:bg-cobalt-deep active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy === "signin" || busy === "signup"
                  ? formMode === "signup"
                    ? "Creating account…"
                    : "Signing in…"
                  : formMode === "signup"
                    ? "Create account"
                    : "Sign in with email"}
              </button>
            </form>

            <div className="mt-5 flex items-center gap-3">
              <span className="h-0.5 flex-1 bg-navy/15" aria-hidden="true" />
              <span className="text-[11px] font-bold uppercase tracking-wide text-navy/55">or</span>
              <span className="h-0.5 flex-1 bg-navy/15" aria-hidden="true" />
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy !== null}
              className="mt-5 flex h-12 w-full items-center justify-center gap-3 border-2 border-navy bg-white px-4 text-sm font-bold text-navy shadow-block-sm transition-colors hover:bg-mist disabled:cursor-not-allowed disabled:opacity-60"
            >
              <FcGoogle size={20} aria-hidden="true" />
              {busy === "google" ? "Signing in…" : "Continue with Google"}
            </button>

            <section className="mt-7 border-t-2 border-navy/15 pt-5" aria-labelledby="test-accounts-title">
              <h3 id="test-accounts-title" className="text-sm font-bold">Try a demo account</h3>
              <p className="mt-1 text-xs leading-relaxed text-navy/70">
                Press one to fill the sign-in form, then hit “Sign in with email”. Demo accounts include sample sites and are limited to {TEST_ACCOUNT_LIMITS.perAccountPerDay} AI requests per day.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {TEST_ACCOUNTS.map((account) => (
                  <button
                    key={account.id}
                    type="button"
                    onClick={() => fillTestAccount(account)}
                    aria-pressed={filledAccount === account.id}
                    className={`border-2 border-navy px-3 py-2 text-left text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt ${filledAccount === account.id ? "bg-signal" : "bg-mist hover:bg-white"}`}
                  >
                    <span className="block font-bold">{account.label}</span>
                    <span className="mt-0.5 block text-navy/70">{account.email}</span>
                    <span className="mt-0.5 block text-navy/70">
                      {getPlan(account.plan).name} — {account.credits} credits
                    </span>
                  </button>
                ))}
              </div>
              {filledAccount && (
                <p className="mt-2 text-xs font-semibold text-navy/75" role="status">
                  Email and password filled in. Press “Sign in with email” above.
                </p>
              )}
            </section>
          </div>
        </main>
      </div>

      <Footer compact />

      {googleOpen && (
        <GoogleAuthDialog
          onClose={() => setGoogleOpen(false)}
          onSignIn={handleGoogleSignIn}
        />
      )}
    </div>
  );
}

export default Login;
