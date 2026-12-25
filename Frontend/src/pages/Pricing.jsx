import { useEffect } from "react";
import { useSelector } from "react-redux";
import { FaArrowRight } from "react-icons/fa6";
import Button from "../components/ui/Button.jsx";
import Footer from "../components/ui/Footer.jsx";
import SiteHeader from "../components/SiteHeader.jsx";
import { CREDIT_COSTS, PLANS, formatPrice } from "../config/plan.js";

export default function Pricing() {
  const status = useSelector((state) => state.user.status);
  const user = useSelector((state) => state.user.userData);
  const authed = status === "authenticated";

  useEffect(() => {
    document.title = "Pricing — Deploy.AI";
  }, []);

  return (
    <div className="flex min-h-dvh flex-col bg-mist text-navy">
      <SiteHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6">
        <p className="text-xs font-semibold text-navy/60">Pricing</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-5xl">Pay for credits, not subscriptions</h1>
        <p className="mt-3 max-w-2xl text-base text-navy/75">
          Every site costs {CREDIT_COSTS.generate} credits to generate and every AI edit costs {CREDIT_COSTS.edit}. Sign-up includes 100 credits. Paid packs are one-time purchases in Indian Rupees (INR) and the credits never expire.
        </p>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {PLANS.map((plan) => {
            const isCurrent = authed && user?.plan === plan.id;
            const href = !authed
              ? plan.id === "free"
                ? "/login"
                : `/login?next=${encodeURIComponent(`/checkout?plan=${plan.id}`)}`
              : plan.id === "free"
                ? "/generate"
                : `/checkout?plan=${plan.id}`;
            const label = plan.id === "free" ? "Start free" : authed ? `Buy ${plan.name}` : `Sign in to buy ${plan.name}`;
            return (
              <section
                key={plan.id}
                className={`flex flex-col border-2 border-navy bg-white p-5 sm:p-6 ${
                  plan.id === "pro" ? "shadow-[8px_8px_0_0_var(--color-signal)]" : "shadow-[6px_6px_0_0_var(--color-navy)]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-xl font-extrabold">{plan.name}</h2>
                  <div className="flex flex-col items-end gap-1">
                    {plan.id === "pro" && (
                      <span className="border-2 border-navy bg-signal px-2 py-0.5 text-xs font-bold">Most popular</span>
                    )}
                    {isCurrent && (
                      <span className="border-2 border-navy bg-mist px-2 py-0.5 text-xs font-bold">Your plan</span>
                    )}
                  </div>
                </div>
                <p className="mt-4 flex items-baseline gap-2">
                  <span className="text-4xl font-extrabold tracking-tight">{formatPrice(plan.price, plan.currency)}</span>
                  <span className="text-sm text-navy/65">{plan.price === 0 ? "to start" : "one-time"}</span>
                </p>
                <p className="mt-1 text-sm font-semibold text-cobalt">{plan.credits.toLocaleString("en-IN")} credits</p>
                <p className="mt-2 text-sm text-navy/70">{plan.summary}</p>
                <ul className="mt-4 flex-1 space-y-2 text-sm">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <span className="font-bold text-cobalt" aria-hidden="true">▸</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <Button to={href} variant={plan.id === "pro" ? "primary" : "secondary"} className="mt-6 w-full">
                  {label}
                  <FaArrowRight size={12} aria-hidden="true" />
                </Button>
              </section>
            );
          })}
        </div>

        <section className="mt-10 border-2 border-navy bg-white p-5 sm:p-6">
          <h2 className="text-lg font-extrabold">How credits work</h2>
          <div className="mt-4 grid gap-4 text-sm text-navy/80 md:grid-cols-3">
            <p>
              <strong className="font-bold text-navy">{CREDIT_COSTS.generate} credits per site.</strong> Charged when generation starts and refunded automatically if the generation fails or you cancel it.
            </p>
            <p>
              <strong className="font-bold text-navy">{CREDIT_COSTS.edit} credits per AI edit.</strong> Charged when an edit starts and refunded if the edit fails, is cancelled, or returns an unusable page.
            </p>
            <p>
              <strong className="font-bold text-navy">Credits do not expire.</strong> Buying a pack adds its credits to your current balance. Publishing, manual code edits, duplicating and downloading are free.
            </p>
          </div>
          <p className="mt-4 text-xs text-navy/65">
            Prices are shown in Indian Rupees (INR) including applicable taxes where required. Checkout collects billing details, supports UPI, cards and net banking, and gives you a downloadable receipt. Shared test accounts cannot make payments.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
