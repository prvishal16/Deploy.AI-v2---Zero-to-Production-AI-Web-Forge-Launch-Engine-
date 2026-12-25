import { useEffect, useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { FaCircleCheck, FaXmark } from "react-icons/fa6";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ACCOUNTS_KEY = "deployai.google.accounts";
const GOOGLE_FONT = { fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif" };

function loadAccounts() {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.email === "string" && EMAIL_RE.test(item.email)) : [];
  } catch {
    return [];
  }
}

function rememberAccount(entry) {
  try {
    const rest = loadAccounts().filter((item) => item.email !== entry.email);
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([entry, ...rest].slice(0, 5)));
  } catch {
    // Google account memory is a convenience only; ignore storage failures.
  }
}

function nameFromEmail(email) {
  const local = String(email).split("@")[0] || "";
  return (
    local
      .split(/[._-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ") || "Google user"
  );
}

function Avatar({ email, size = "md" }) {
  const initial = (String(email).trim().charAt(0) || "G").toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-[#1a73e8] font-medium text-white ${size === "lg" ? "h-10 w-10 text-base" : "h-8 w-8 text-sm"}`}
    >
      {initial}
    </span>
  );
}

export default function GoogleAuthDialog({ onClose, onSignIn }) {
  const [accounts] = useState(loadAccounts);
  const [step, setStep] = useState(() => (loadAccounts().length > 0 ? "chooser" : "email"));
  const [email, setEmail] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose, submitting]);

  const handleEmailSubmit = (event) => {
    event.preventDefault();
    if (submitting) return;
    const clean = email.trim().toLowerCase();
    if (!EMAIL_RE.test(clean)) {
      setError("Enter a valid email address to continue.");
      return;
    }
    setError("");
    setEmail(clean);
    setStep("consent");
  };

  const handleContinue = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError("");
    const known = accounts.find((item) => item.email === email);
    const name = known?.name || nameFromEmail(email);
    try {
      await onSignIn({ email, name });
      rememberAccount({ email, name });
    } catch (err) {
      setError(err?.message || "Google sign-in failed. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-[#202124]/60 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sign in with Google"
        aria-labelledby="google-auth-title"
        style={GOOGLE_FONT}
        className="relative w-full max-w-[420px] rounded-[28px] bg-white text-[#1f1f1f] shadow-[0_24px_70px_rgba(0,0,0,0.45)]"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close Google sign-in"
          className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full text-[#5f6368] transition-colors hover:bg-[#f1f3f4] disabled:opacity-50"
        >
          <FaXmark size={16} aria-hidden="true" />
        </button>

        <div className="px-7 pb-8 pt-7 sm:px-8">
          <div className="flex items-center gap-2">
            <FcGoogle size={26} aria-hidden="true" />
            <span className="text-[15px] font-medium tracking-tight text-[#5f6368]">Google</span>
          </div>

          {step === "chooser" && (
            <div className="mt-5">
              <h2 id="google-auth-title" className="text-[22px] font-normal leading-tight text-[#1f1f1f]">
                Choose an account
              </h2>
              <p className="mt-1.5 text-sm text-[#5f6368]">to continue to Deploy.AI</p>
              <ul className="mt-5 space-y-2">
                {accounts.map((account) => (
                  <li key={account.email}>
                    <button
                      type="button"
                      onClick={() => {
                        setEmail(account.email);
                        setError("");
                        setStep("consent");
                      }}
                      className="flex w-full items-center gap-3 border border-[#dadce0] px-4 py-2.5 text-left transition-colors hover:bg-[#f7f8f8]"
                      style={{ borderRadius: 16 }}
                    >
                      <Avatar email={account.email} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-[#1f1f1f]">{account.name || nameFromEmail(account.email)}</span>
                        <span className="block truncate text-xs text-[#5f6368]">{account.email}</span>
                      </span>
                    </button>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail("");
                      setError("");
                      setCreating(false);
                      setStep("email");
                    }}
                    className="flex w-full items-center gap-3 border border-dashed border-[#dadce0] px-4 py-2.5 text-left text-sm font-medium text-[#1a73e8] transition-colors hover:bg-[#f7f8f8]"
                    style={{ borderRadius: 16 }}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#dadce0] text-[#5f6368]" aria-hidden="true">
                      +
                    </span>
                    Use another account
                  </button>
                </li>
              </ul>
            </div>
          )}

          {step === "email" && (
            <form onSubmit={handleEmailSubmit} noValidate className="mt-5">
              <h2 id="google-auth-title" className="text-[22px] font-normal leading-tight text-[#1f1f1f]">
                {creating ? "Create your Google Account" : "Sign in"}
              </h2>
              <p className="mt-1.5 text-sm text-[#5f6368]">
                {creating ? "to continue to Deploy.AI" : "Use your Google Account to continue to Deploy.AI"}
              </p>
              <div className="mt-6">
                <label htmlFor="google-email" className="sr-only">
                  Email
                </label>
                <input
                  id="google-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoFocus
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (error) setError("");
                  }}
                  placeholder="Email"
                  aria-invalid={error ? "true" : undefined}
                  aria-describedby={error ? "google-email-error" : undefined}
                  className="h-12 w-full bg-white px-3.5 text-[15px] text-[#1f1f1f] outline-none placeholder:text-[#80868b]"
                  style={{
                    borderRadius: 4,
                    border: `1px solid ${error ? "#b3261e" : "#747775"}`,
                    boxShadow: error ? "none" : undefined,
                  }}
                />
                {error && (
                  <p id="google-email-error" role="alert" className="mt-1.5 text-xs text-[#b3261e]">
                    {error}
                  </p>
                )}
                {creating && !error && (
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5f6368]">
                    Enter the email you want to use. Your Google Account for Deploy.AI is created when you press Continue.
                  </p>
                )}
              </div>
              <div className="mt-8 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setCreating(true);
                    setError("");
                  }}
                  className="text-sm font-medium text-[#1a73e8] hover:underline"
                >
                  Create account
                </button>
                <div className="flex items-center gap-2">
                  {accounts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setStep("chooser");
                      }}
                      className="h-10 rounded-full px-4 text-sm font-medium text-[#1a73e8] hover:bg-[#f1f3f4]"
                    >
                      Back
                    </button>
                  )}
                  <button
                    type="submit"
                    className="h-10 rounded-full bg-[#0b57d0] px-7 text-sm font-medium text-white transition-colors hover:bg-[#0b57d0]/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b57d0]"
                  >
                    Next
                  </button>
                </div>
              </div>
            </form>
          )}

          {step === "consent" && (
            <div className="mt-5">
              <h2 id="google-auth-title" className="text-[20px] font-normal leading-snug text-[#1f1f1f]">
                Deploy.AI wants to access your Google Account
              </h2>
              <div className="mt-4 flex items-center gap-3 border border-[#dadce0] px-3 py-2" style={{ borderRadius: 16 }}>
                <Avatar email={email} size="lg" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-[#1f1f1f]">
                    {accounts.find((item) => item.email === email)?.name || nameFromEmail(email)}
                  </span>
                  <span className="block truncate text-xs text-[#5f6368]">{email}</span>
                </span>
              </div>
              <p className="mt-5 text-sm text-[#3c4043]">This will allow Deploy.AI to:</p>
              <ul className="mt-3 space-y-2.5 text-sm text-[#3c4043]">
                <li className="flex items-start gap-2.5">
                  <FaCircleCheck size={15} className="mt-0.5 shrink-0 text-[#1a73e8]" aria-hidden="true" />
                  See your primary Google Account email address
                </li>
                <li className="flex items-start gap-2.5">
                  <FaCircleCheck size={15} className="mt-0.5 shrink-0 text-[#1a73e8]" aria-hidden="true" />
                  See your personal info, including your name and profile picture
                </li>
              </ul>
              <p className="mt-4 text-xs leading-relaxed text-[#5f6368]">
                By continuing, Google will share your name and email address with Deploy.AI. You can review access at any time in your Google Account.
              </p>
              {error && (
                <p role="alert" className="mt-4 rounded-lg bg-[#fce8e6] px-3 py-2 text-xs font-medium text-[#b3261e]">
                  {error}
                </p>
              )}
              <div className="mt-7 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={submitting}
                  className="h-10 rounded-full px-5 text-sm font-medium text-[#1a73e8] transition-colors hover:bg-[#f1f3f4] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleContinue}
                  disabled={submitting}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0b57d0] px-6 text-sm font-medium text-white transition-colors hover:bg-[#0b57d0]/90 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {submitting && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" />}
                  {submitting ? "Signing in…" : "Continue"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
