import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { FaArrowRight, FaBolt, FaCode, FaMobileScreenButton, FaRocket } from "react-icons/fa6";
import Button from "../components/ui/Button.jsx";
import SiteHeader from "../components/SiteHeader.jsx";
import Brand from "../components/ui/Brand.jsx";
import Playground from "../components/Playground.jsx";
import FeatureReveal from "../components/FeatureReveal.jsx";
import { CREDIT_COSTS, PLANS, formatPrice } from "../config/plan.js";

const steps = [
  {
    icon: FaBolt,
    title: "Describe the site",
    body: "Say what it is, who it serves and what it must include. Pick a visual direction if you have one.",
  },
  {
    icon: FaCode,
    title: "Refine it in the editor",
    body: "Read the full HTML, ask the AI for changes, edit the code yourself, save versions and preview at any screen size.",
  },
  {
    icon: FaRocket,
    title: "Publish a link",
    body: "One click turns your draft into a public page at a shareable link. Unpublish whenever you want.",
  },
];



export default function Home() {
  const navigate = useNavigate();
  const status = useSelector((state) => state.user.status);
  const authed = status === "authenticated";

  useEffect(() => {
    document.title = "Deploy.AI — Zero Prompt to Production Website";
  }, []);

  return (
    <div className="min-h-dvh bg-mist text-navy">
      <SiteHeader />

      <main>
        <section className="border-b-2 border-navy bg-workshop">
          <div className="mx-auto max-w-[1400px] px-4 pb-10 pt-8 sm:px-6 lg:pb-10 lg:pt-8">
            <div className="grid items-start gap-8 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-6 xl:gap-10">
              <div>
                <p className="inline-flex items-center gap-2 border-2 border-navy bg-signal px-2.5 py-1 text-xs font-bold">
                  <FaBolt size={11} aria-hidden="true" />
                  AI-Powered Website Generation
                </p>
                <h1 className="mt-4 text-4xl font-extrabold leading-[1.03] tracking-tight sm:text-5xl">
                  Zero Prompt to
                  <br />
                  <span className="text-cobalt">Production Website</span>
                </h1>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-navy/75">
                  Describe your idea — Deploy.AI writes, previews, and launches your fully responsive website in seconds.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Button to={authed ? "/generate" : "/login"} size="lg">
                    {authed ? "Generate a site" : "Start free — 100 credits"}
                    <FaArrowRight size={13} aria-hidden="true" />
                  </Button>
                  <Button to="/pricing" variant="secondary" size="lg">
                    See plans
                  </Button>
                </div>
                <p className="mt-3 text-xs text-navy/65">
                  No credit card needed to start. {CREDIT_COSTS.generate} credits per generated website, {CREDIT_COSTS.edit} per AI edit. Prices in INR.
                </p>

                <div className="mt-7">
                  <FeatureReveal />
                </div>
              </div>

              <div id="studio" aria-label="Live editor and preview" className="min-w-0">
                <Playground embedded compact />
              </div>
            </div>
          </div>
        </section>

        <section className="border-b-2 border-navy bg-white">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">From idea to link in three steps</h2>
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {steps.map((step, index) => {
                const Icon = step.icon;
                return (
                  <div key={step.title} className="border-2 border-navy bg-mist p-5">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 place-items-center border-2 border-navy bg-signal" aria-hidden="true">
                        <Icon size={16} />
                      </span>
                      <span className="text-xs font-bold text-navy/60">Step {index + 1}</span>
                    </div>
                    <h3 className="mt-4 text-lg font-extrabold">{step.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-navy/75">{step.body}</p>
                  </div>
                );
              })}
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button to="/templates" variant="secondary">
                Browse sample websites
                <FaArrowRight size={11} aria-hidden="true" />
              </Button>
              <Button to="/features" variant="ghost">
                See all features
              </Button>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Simple credit packs</h2>
              <p className="mt-2 max-w-xl text-sm text-navy/70">
                Start with 100 free credits. Top up with a one-time pack whenever you need more sites or edits. Credits never expire.
              </p>
            </div>
            <Button to="/pricing" variant="secondary" size="lg">
              Compare plans
            </Button>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {PLANS.map((plan) => (
              <div key={plan.id} className="flex flex-col border-2 border-navy bg-white p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-lg font-extrabold">{plan.name}</h3>
                  {plan.id === "pro" && (
                    <span className="border-2 border-navy bg-signal px-2 py-0.5 text-[11px] font-bold">Popular</span>
                  )}
                </div>
                <p className="mt-2 text-3xl font-extrabold tracking-tight">{formatPrice(plan.price, plan.currency)}</p>
                <p className="mt-1 text-sm text-navy/70">
                  {plan.credits.toLocaleString("en-IN")} credits · {plan.summary}
                </p>
                <Button
                  to={authed ? (plan.id === "free" ? "/generate" : "/upgrade") : "/login"}
                  variant={plan.id === "pro" ? "primary" : "secondary"}
                  className="mt-5 w-full"
                >
                  {plan.id === "free" ? "Start free" : `Get ${plan.name}`}
                </Button>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-navy bg-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <Brand />
              <p className="mt-2 max-w-xs text-xs leading-relaxed text-navy/65">
                Zero prompt to production website — describe your idea and Deploy.AI writes, previews and launches it in seconds.
              </p>
            </div>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-navy/75">
              <Link to="/features" className="hover:text-navy">Features</Link>
              <Link to="/playground" className="hover:text-navy">Playground</Link>
              <Link to="/templates" className="hover:text-navy">Templates</Link>
              <Link to="/pricing" className="hover:text-navy">Pricing</Link>
              <Link to="/docs" className="hover:text-navy">Docs</Link>
              <Link to="/terms" className="hover:text-navy">Terms</Link>
              <Link to="/privacy" className="hover:text-navy">Privacy</Link>
              <button
                type="button"
                onClick={() => navigate(authed ? "/dashbord" : "/login")}
                className="font-semibold hover:text-navy"
              >
                {authed ? "Dashboard" : "Sign in"}
              </button>
            </nav>
          </div>
          <div className="mt-7 flex flex-col gap-2 border-t-2 border-navy/10 pt-4 text-xs text-navy/60 sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 prvishal16. All rights reserved.</p>
            <a
              href="https://github.com/prvishal16"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-cobalt underline underline-offset-2 hover:text-cobalt-deep"
            >
              prvishal16 on GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
