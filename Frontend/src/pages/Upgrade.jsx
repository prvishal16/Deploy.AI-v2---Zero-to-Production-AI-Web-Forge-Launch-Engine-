import { useEffect } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { FaArrowRight, FaCircleCheck, FaRegCreditCard } from "react-icons/fa6";
import SiteHeader from "../components/SiteHeader.jsx";
import Footer from "../components/ui/Footer.jsx";
import Button from "../components/ui/Button.jsx";
import { PLANS, formatPrice, getPlan } from "../config/plan.js";

const paidPlans = PLANS.filter((plan) => plan.id !== "free");

export default function Upgrade() {
  const user = useSelector((state) => state.user.userData);
  const currentPlan = getPlan(user?.plan);

  useEffect(() => {
    document.title = "Upgrade — Deploy.AI";
  }, []);

  return (
    <div className="flex min-h-dvh flex-col bg-mist text-navy">
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        <p className="text-xs font-semibold text-navy/60">Upgrade</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Top up your credits</h1>
        <p className="mt-2 max-w-2xl text-sm text-navy/75">
          One-time credit packs in Indian Rupees (INR). Credits are added to your account as soon as your payment is confirmed and never expire. You currently have{" "}
          <strong className="font-bold text-navy">{user?.credit ?? 0} credits</strong> on the {currentPlan.name} plan.
        </p>

        {user?.isTestAccount && (
          <p role="alert" className="mt-5 border-2 border-navy bg-signal px-4 py-3 text-sm font-medium">
            You are signed in to a shared test account. Payments are turned off for test accounts — sign in with your own account to buy credits.
          </p>
        )}

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {paidPlans.map((plan) => {
            const isCurrent = user?.plan === plan.id;
            return (
              <section
                key={plan.id}
                className={`flex flex-col border-2 border-navy bg-white p-5 sm:p-6 ${
                  plan.id === "pro" ? "shadow-[8px_8px_0_0_var(--color-signal)]" : "shadow-[6px_6px_0_0_var(--color-navy)]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-extrabold">{plan.name}</h2>
                    <p className="mt-1 text-sm text-navy/70">{plan.summary}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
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
                  <span className="text-sm text-navy/65">one-time · {plan.credits.toLocaleString("en-IN")} credits</span>
                </p>
                <ul className="mt-4 flex-1 space-y-2 text-sm">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <FaCircleCheck size={13} className="mt-1 shrink-0 text-cobalt" aria-hidden="true" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                {user?.isTestAccount ? (
                  <Button type="button" disabled className="mt-6 w-full" variant={plan.id === "pro" ? "primary" : "secondary"}>
                    Payments off for test accounts
                  </Button>
                ) : (
                  <Button
                    to={`/checkout?plan=${plan.id}`}
                    variant={plan.id === "pro" ? "primary" : "secondary"}
                    className="mt-6 w-full"
                  >
                    Continue to checkout · {formatPrice(plan.price, plan.currency)}
                    <FaArrowRight size={12} aria-hidden="true" />
                  </Button>
                )}
              </section>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-2 border-navy bg-white p-5">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <FaRegCreditCard size={14} aria-hidden="true" />
              Buying credits for the first time?
            </h2>
            <p className="mt-1 text-sm text-navy/70">
              Checkout asks for billing details for your receipt, lets you pick a payment method and produces a downloadable receipt the moment payment succeeds.
            </p>
          </div>
          <Link to="/profile" className="text-sm font-bold text-cobalt underline underline-offset-2">
            View payment history
          </Link>
        </div>

        <p className="mt-6 text-xs leading-relaxed text-navy/65">
          {user?.plan && user.plan !== "free" ? `You are on ${currentPlan.name}. ` : ""}
          Buying a pack adds its credits on top of your current balance and upgrades your sample access to the higher tier. Shared test accounts cannot make payments. Questions about a charge? Visit{" "}
          <Link to="/profile" className="font-bold text-cobalt underline underline-offset-2">
            your profile
          </Link>{" "}
          to download receipts and see payment history.
        </p>
      </main>
      <Footer />
    </div>
  );
}
