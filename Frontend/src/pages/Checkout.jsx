import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  FaArrowLeft,
  FaArrowRight,
  FaBuildingColumns,
  FaCircleCheck,
  FaDownload,
  FaLock,
  FaRegCreditCard,
  FaReceipt,
} from "react-icons/fa6";
import SiteHeader from "../components/SiteHeader.jsx";
import Footer from "../components/ui/Footer.jsx";
import Button from "../components/ui/Button.jsx";
import { useToast } from "../components/ui/toastContext.js";
import { getErrorMessage, isUnauthorized } from "../api.js";
import { PLANS, CREDIT_COSTS, formatDate, formatPrice, getPlan } from "../config/plan.js";
import { downloadReceipt, methodLabel, openReceipt, receiptNumberFor } from "../lib/receipt.js";
import { loadRazorpay } from "../lib/razorpay.js";
import { clearSession, setUser, updateUser } from "../redux/userSlice.js";
import { useMode, useServices } from "../services/mode.jsx";

const PAID_PLANS = PLANS.filter((plan) => plan.id !== "free");

const METHODS = [
  { id: "upi", label: "UPI", hint: "Google Pay, PhonePe, Paytm or any UPI app" },
  { id: "card", label: "Card", hint: "Credit or debit card" },
  { id: "netbanking", label: "Net banking", hint: "All major Indian banks" },
];

const BANKS = [
  "HDFC Bank",
  "ICICI Bank",
  "State Bank of India",
  "Axis Bank",
  "Kotak Mahindra Bank",
  "Punjab National Bank",
  "Bank of Baroda",
  "Yes Bank",
];

const inputBase =
  "w-full border-2 bg-white px-3 py-2 text-sm text-navy placeholder:text-navy/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cobalt";

function Field({ id, label, error, hint, optional, className = "", as = "input", children, ...props }) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const borderClass = error ? "border-danger" : "border-navy";
  return (
    <div className={className}>
      <label htmlFor={id} className="flex items-baseline justify-between text-xs font-bold text-navy">
        <span>{label}</span>
        {optional && <span className="text-[10px] font-semibold text-navy/50">Optional</span>}
      </label>
      {as === "select" ? (
        <select id={id} aria-invalid={error ? "true" : undefined} aria-describedby={describedBy} className={`mt-1.5 ${inputBase} ${borderClass}`} {...props}>
          {children}
        </select>
      ) : (
        <input id={id} aria-invalid={error ? "true" : undefined} aria-describedby={describedBy} className={`mt-1.5 ${inputBase} ${borderClass}`} {...props} />
      )}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs font-semibold text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-navy/60">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function validateBilling(values) {
  const errors = {};
  if (values.name.trim().length < 2) errors.name = "Enter the full name for the receipt.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = "Enter a valid email address.";
  if (!/^[6-9]\d{9}$/.test(values.phone.replace(/[\s-]/g, ""))) errors.phone = "Enter a 10-digit Indian mobile number.";
  if (values.address.trim().length < 6) errors.address = "Enter your street address.";
  if (!values.city.trim()) errors.city = "Enter your city.";
  if (!values.state.trim()) errors.state = "Enter your state.";
  if (!/^\d{6}$/.test(values.pin.trim())) errors.pin = "Enter a 6-digit PIN code.";
  if (values.gstin.trim() && values.gstin.trim().length !== 15) errors.gstin = "GSTIN should be 15 characters, or leave it blank.";
  return errors;
}

function validatePayment(method, values) {
  const errors = {};
  if (method === "upi") {
    if (!/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(values.vpa.trim())) errors.vpa = "Enter a valid UPI ID, like yourname@okhdfc.";
  } else if (method === "card") {
    const digits = values.cardNumber.replace(/\s/g, "");
    if (!/^\d{16}$/.test(digits)) errors.cardNumber = "Enter the 16-digit card number.";
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(values.expiry.trim())) errors.expiry = "Use MM/YY.";
    if (!/^\d{3}$/.test(values.cvv.trim())) errors.cvv = "3 digits.";
  } else if (method === "netbanking") {
    if (!values.bank) errors.bank = "Choose your bank.";
  }
  return errors;
}

function SummaryRow({ label, value, strong }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <dt className={strong ? "font-extrabold" : "text-navy/70"}>{label}</dt>
      <dd className={`text-right ${strong ? "text-base font-extrabold" : "font-semibold"}`}>{value}</dd>
    </div>
  );
}

export default function Checkout() {
  const services = useServices();
  const { mode } = useMode();
  const simulated = mode !== "live";
  const user = useSelector((state) => state.user.userData);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const planId = searchParams.get("plan") === "enterprise" ? "enterprise" : "pro";
  const plan = getPlan(planId);

  const [billing, setBilling] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: "",
    address: "",
    city: "",
    state: "",
    pin: "",
    gstin: "",
  });
  const [billingErrors, setBillingErrors] = useState({});
  const [method, setMethod] = useState("upi");
  const [payment, setPayment] = useState({ vpa: "", cardNumber: "", expiry: "", cvv: "", bank: "" });
  const [paymentErrors, setPaymentErrors] = useState({});
  const [paymentMessage, setPaymentMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [order, setOrder] = useState(null);
  const [paidOrder, setPaidOrder] = useState(null);
  const [config, setConfig] = useState({ loading: true, configured: false });
  const formErrorRef = useRef(null);
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    document.title = "Checkout — Deploy.AI";
  }, []);

  useEffect(() => {
    let active = true;
    services.payments
      .config()
      .then((data) => {
        if (active) setConfig({ loading: false, configured: Boolean(data?.configured || data?.keyId) });
      })
      .catch(() => {
        if (active) setConfig({ loading: false, configured: simulated });
      });
    return () => {
      active = false;
    };
  }, [services, simulated]);

  useEffect(() => {
    if (formError && formErrorRef.current) {
      formErrorRef.current.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [formError]);

  const available = simulated ? true : config.loading ? false : config.configured;
  const blockedByTestAccount = Boolean(user?.isTestAccount) && !simulated;

  const total = useMemo(() => formatPrice(plan.price, plan.currency), [plan]);

  const selectPlan = (nextId) => {
    if (nextId === plan.id || processing) return;
    setFormError("");
    setPaymentErrors({});
    setPaymentMessage("");
    setSearchParams({ plan: nextId }, { replace: true });
  };

  const updateBilling = (field) => (event) => {
    const value = event.target.value;
    setBilling((current) => ({ ...current, [field]: value }));
    setBillingErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  };

  const updatePayment = (field) => (event) => {
    let value = event.target.value;
    if (field === "cardNumber") {
      value = value.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
    } else if (field === "expiry") {
      const digits = value.replace(/\D/g, "").slice(0, 4);
      value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    } else if (field === "cvv") {
      value = value.replace(/\D/g, "").slice(0, 3);
    }
    setPayment((current) => ({ ...current, [field]: value }));
    setPaymentErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
    setPaymentMessage("");
  };

  const chooseMethod = (nextMethod) => {
    if (processing) return;
    setMethod(nextMethod);
    setPaymentErrors({});
    setPaymentMessage("");
  };

  const handlePay = async (event) => {
    event.preventDefault();
    if (processing) return;
    setFormError("");
    setPaymentMessage("");

    if (blockedByTestAccount) {
      setFormError("Test accounts cannot make payments. Sign in with your own account to buy credits.");
      return;
    }
    if (!available) {
      setFormError("Payments are not available right now. Please try again in a moment.");
      return;
    }

    const nextBillingErrors = validateBilling(billing);
    setBillingErrors(nextBillingErrors);
    if (Object.keys(nextBillingErrors).length > 0) {
      setFormError("Please fix the highlighted billing details.");
      const firstInvalid = Object.keys(nextBillingErrors)[0];
      document.getElementById(`billing-${firstInvalid}`)?.focus();
      return;
    }

    if (simulated) {
      const nextPaymentErrors = validatePayment(method, payment);
      setPaymentErrors(nextPaymentErrors);
      if (Object.keys(nextPaymentErrors).length > 0) {
        setPaymentMessage("Please check the highlighted payment details.");
        const firstInvalid = Object.keys(nextPaymentErrors)[0];
        document.getElementById(`pay-${firstInvalid}`)?.focus();
        return;
      }
    }

    setProcessing(true);

    const billingPayload = {
      name: billing.name.trim(),
      email: billing.email.trim(),
      phone: billing.phone.replace(/[\s-]/g, ""),
      address: billing.address.trim(),
      city: billing.city.trim(),
      state: billing.state.trim(),
      pin: billing.pin.trim(),
      country: "India",
    };
    if (billing.gstin.trim()) billingPayload.gstin = billing.gstin.trim().toUpperCase();

    let created;
    try {
      created = await services.payments.createOrder(plan.id, { billing: billingPayload });
    } catch (err) {
      if (!aliveRef.current) return;
      setProcessing(false);
      if (isUnauthorized(err)) {
        dispatch(clearSession());
        navigate(`/login?next=${encodeURIComponent(`/checkout?plan=${plan.id}`)}`, { replace: true });
        return;
      }
      setFormError(getErrorMessage(err, "Could not start checkout. Please try again."));
      return;
    }

    if (!aliveRef.current) return;
    const newOrder = created?.order || null;
    setOrder(newOrder);

    if (simulated) {
      if (!newOrder?.id) {
        setProcessing(false);
        setFormError("Could not start checkout. Please try again.");
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 1400));
      if (!aliveRef.current) return;
      try {
        const result = await services.payments.simulate(newOrder.id, "success", { paymentMethod: method });
        if (!aliveRef.current) return;
        if (!result?.success) {
          setProcessing(false);
          setPaymentMessage(result?.message || "The payment did not go through. No credits were added.");
          return;
        }
        if (result.user) dispatch(setUser(result.user));
        else dispatch(updateUser({}));
        setPaidOrder(result.order || { ...newOrder, status: "paid", credited: true, paidAt: new Date().toISOString(), paymentMethod: method });
        setProcessing(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (err) {
        if (!aliveRef.current) return;
        setProcessing(false);
        setPaymentMessage(getErrorMessage(err, "The payment did not go through. No credits were added."));
      }
      return;
    }

    const razorpayOrderId = newOrder?.razorpayOrderId || created?.checkout?.order_id;
    let settled = false;
    const fail = async (message) => {
      if (settled) return;
      settled = true;
      if (!aliveRef.current) return;
      setProcessing(false);
      setFormError(message);
      try {
        const me = await services.auth.me();
        if (aliveRef.current && me?.user) dispatch(setUser(me.user));
      } catch {
        // The header balance will update on the next page load.
      }
    };

    try {
      const Razorpay = await loadRazorpay();
      if (!aliveRef.current) return;
      const checkout = created?.checkout || {};
      const rzp = new Razorpay({
        key: checkout.key || created?.keyId,
        amount: checkout.amount ?? newOrder?.amount ?? plan.price * 100,
        currency: checkout.currency || newOrder?.currency || plan.currency,
        name: checkout.name || "Deploy.AI",
        description: checkout.description || `${plan.name} credit pack`,
        order_id: checkout.order_id || razorpayOrderId,
        prefill: { name: billingPayload.name, email: billingPayload.email, contact: billingPayload.phone },
        notes: { plan: plan.id },
        theme: { color: "#2337d6" },
        handler: async (response) => {
          try {
            const verified = await services.payments.verify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            if (verified?.user) dispatch(setUser(verified.user));
            else dispatch(updateUser({}));
            const paid = {
              ...(newOrder || {}),
              ...(verified?.order || {}),
              status: "paid",
              paidAt: verified?.order?.paidAt || new Date().toISOString(),
              razorpayPaymentId: verified?.order?.razorpayPaymentId || response.razorpay_payment_id,
              paymentMethod: verified?.order?.paymentMethod || "razorpay",
              billing: verified?.order?.billing || billingPayload,
            };
            if (!aliveRef.current) return;
            settled = true;
            setPaidOrder(paid);
            setProcessing(false);
            window.scrollTo({ top: 0, behavior: "smooth" });
          } catch (err) {
            await fail(
              `We could not verify the payment automatically. If credits were added you will see them in the header; otherwise contact support with payment ID ${response.razorpay_payment_id}. ${getErrorMessage(err, "")}`.trim(),
            );
          }
        },
        modal: {
          ondismiss: () => {
            if (settled) return;
            settled = true;
            if (razorpayOrderId) services.payments.cancel(razorpayOrderId).catch(() => {});
            if (aliveRef.current) {
              setProcessing(false);
              setFormError("Checkout closed before payment. No credits were added.");
            }
          },
        },
      });
      rzp.on("payment.failed", (response) => {
        if (settled) return;
        settled = true;
        if (razorpayOrderId) services.payments.cancel(razorpayOrderId).catch(() => {});
        if (aliveRef.current) {
          setProcessing(false);
          setFormError(`Payment failed: ${response?.error?.description || "The payment did not go through."} No credits were added.`);
        }
      });
      rzp.open();
    } catch (err) {
      if (razorpayOrderId) services.payments.cancel(razorpayOrderId).catch(() => {});
      settled = true;
      if (aliveRef.current) {
        setProcessing(false);
        setFormError(getErrorMessage(err, "Could not open Razorpay Checkout. Please try again."));
      }
    }
  };

  if (paidOrder) {
    const receiptPlan = getPlan(paidOrder.plan);
    const paidDate = paidOrder.paidAt || paidOrder.createdAt;
    const reference = paidOrder.razorpayPaymentId || paidOrder.razorpayOrderId || paidOrder.id;
    const handleDownloadReceipt = () => {
      const fileName = downloadReceipt(paidOrder, user);
      toast.success(`Receipt downloaded: ${fileName}`);
    };
    return (
      <div className="flex min-h-dvh flex-col bg-mist text-navy">
        <SiteHeader />
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
          <div className="border-2 border-navy bg-paper p-6 shadow-[8px_8px_0_0_var(--color-signal)] sm:p-8">
            <div className="flex flex-wrap items-start gap-4">
              <span className="grid h-14 w-14 shrink-0 place-items-center border-2 border-navy bg-signal shadow-block-sm" aria-hidden="true">
                <FaCircleCheck size={26} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-navy/60">Order confirmed</p>
                <h1 className="mt-0.5 text-3xl font-extrabold tracking-tight">Payment successful</h1>
                <p className="mt-2 text-sm text-navy/75">
                  <strong className="font-bold text-navy">+{Number(paidOrder.credits || receiptPlan.credits).toLocaleString("en-IN")} credits</strong> were added to{" "}
                  <strong className="font-bold text-navy">{paidOrder.billing?.email || user?.email || "your account"}</strong>. Your {receiptPlan.name} pack is active.
                </p>
              </div>
              <span className="border-2 border-navy bg-signal px-2.5 py-1 text-xs font-bold">Paid</span>
            </div>

            <div className="mt-7 border-2 border-navy">
              <div className="flex items-center gap-2 border-b-2 border-navy bg-mist px-4 py-2.5">
                <FaReceipt size={13} aria-hidden="true" />
                <h2 className="text-sm font-extrabold">Receipt summary</h2>
              </div>
              <dl className="grid gap-x-8 gap-y-3 p-4 sm:grid-cols-2 sm:p-5">
                <SummaryRow label="Receipt number" value={<span className="font-mono text-xs">{receiptNumberFor(paidOrder)}</span>} />
                <SummaryRow label="Date" value={formatDate(paidDate, { day: "numeric", month: "long", year: "numeric" })} />
                <SummaryRow label="Credit pack" value={receiptPlan.name} />
                <SummaryRow label="Credits added" value={`+${Number(paidOrder.credits || receiptPlan.credits).toLocaleString("en-IN")}`} />
                <SummaryRow label="Payment method" value={methodLabel(paidOrder.paymentMethod)} />
                <SummaryRow label="Payment reference" value={<span className="font-mono text-xs">{reference}</span>} />
                {paidOrder.billing?.name && (
                  <div className="sm:col-span-2">
                    <SummaryRow
                      label="Billed to"
                      value={
                        <>
                          {paidOrder.billing.name}
                          {paidOrder.billing.address ? `, ${paidOrder.billing.address}` : ""}
                          {paidOrder.billing.city ? `, ${paidOrder.billing.city}` : ""}
                          {paidOrder.billing.pin ? ` — ${paidOrder.billing.pin}` : ""}
                        </>
                      }
                    />
                  </div>
                )}
                <div className="border-t-2 border-navy pt-3 sm:col-span-2">
                  <SummaryRow strong label={paidOrder.status === "paid" ? "Total paid" : "Total due"} value={formatPrice((paidOrder.amount || 0) / 100, paidOrder.currency)} />
                </div>
              </dl>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                size="md"
                onClick={handleDownloadReceipt}
              >
                <FaDownload size={12} aria-hidden="true" />
                Download receipt
              </Button>
              <Button variant="secondary" size="md" onClick={() => openReceipt(paidOrder, user)}>
                <FaReceipt size={12} aria-hidden="true" />
                View receipt
              </Button>
              <Button to="/generate" variant="inverse" size="md">
                Generate a site
                <FaArrowRight size={11} aria-hidden="true" />
              </Button>
              <Button to="/profile" variant="ghost" size="md">
                Payment history
              </Button>
            </div>

            <p className="mt-5 text-xs leading-relaxed text-navy/65">
              A copy of this receipt stays available under{" "}
              <Link to="/profile" className="font-bold text-cobalt underline underline-offset-2">
                Profile → Payment history
              </Link>
              . Each generated website costs {CREDIT_COSTS.generate} credits and each AI edit costs {CREDIT_COSTS.edit}; you currently have{" "}
              <strong className="font-bold text-navy">{user?.credit ?? 0}</strong> credits.
            </p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-mist text-navy">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Link to="/pricing" className="inline-flex items-center gap-1.5 text-xs font-bold text-navy/70 hover:text-navy">
          <FaArrowLeft size={10} aria-hidden="true" />
          Back to plans
        </Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-navy/60">Checkout</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Complete your credit purchase</h1>
          </div>
          <p className="text-sm text-navy/70">
            Signed in as <strong className="font-bold text-navy">{user?.email}</strong>
          </p>
        </div>

        {blockedByTestAccount && (
          <p role="alert" className="mt-5 border-2 border-navy bg-signal px-4 py-3 text-sm font-medium">
            You are signed in to a shared test account. Payments are turned off for test accounts on the live server — sign in with your own account to buy credits.
          </p>
        )}

        {!config.loading && !available && (
          <p role="alert" className="mt-5 border-2 border-navy bg-white px-4 py-3 text-sm font-medium">
            Payments are temporarily unavailable. Please try again shortly or contact{" "}
            <a href={`mailto:${import.meta.env.VITE_SUPPORT_EMAIL || "support@deploy.ai"}`} className="font-bold text-cobalt underline underline-offset-2">
              {import.meta.env.VITE_SUPPORT_EMAIL || "support@deploy.ai"}
            </a>
            .
          </p>
        )}

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <form id="checkout-form" onSubmit={handlePay} noValidate className="space-y-6">
            {formError && (
              <p ref={formErrorRef} role="alert" className="border-2 border-navy bg-danger-soft px-4 py-3 text-sm font-medium">
                {formError}
              </p>
            )}

            <section className="border-2 border-navy bg-paper p-5 shadow-block-sm sm:p-6" aria-labelledby="step-plan">
              <div className="flex items-baseline gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center border-2 border-navy bg-navy text-xs font-extrabold text-white" aria-hidden="true">
                  1
                </span>
                <h2 id="step-plan" className="text-lg font-extrabold">Choose your credit pack</h2>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Credit pack">
                {PAID_PLANS.map((option) => {
                  const active = option.id === plan.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => selectPlan(option.id)}
                      disabled={processing}
                      className={`relative border-2 border-navy p-4 text-left transition-colors disabled:cursor-not-allowed ${
                        active ? "bg-mist shadow-block-sm" : "bg-white hover:bg-mist/60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-base font-extrabold">{option.name}</p>
                          <p className="mt-0.5 text-xs text-navy/65">{option.summary}</p>
                        </div>
                        <span
                          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center border-2 border-navy ${active ? "bg-navy" : "bg-white"}`}
                          aria-hidden="true"
                        >
                          {active && <span className="h-2 w-2 bg-signal" />}
                        </span>
                      </div>
                      <p className="mt-3 flex items-baseline gap-2">
                        <span className="text-2xl font-extrabold tracking-tight">{formatPrice(option.price, option.currency)}</span>
                        <span className="text-xs font-semibold text-cobalt">
                          {Number(option.credits).toLocaleString("en-IN")} credits
                        </span>
                      </p>
                      {option.id === "pro" && (
                        <span className="absolute -top-2.5 left-3 border-2 border-navy bg-signal px-1.5 py-0.5 text-[10px] font-bold">Most popular</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="border-2 border-navy bg-paper p-5 shadow-block-sm sm:p-6" aria-labelledby="step-billing">
              <div className="flex items-baseline gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center border-2 border-navy bg-navy text-xs font-extrabold text-white" aria-hidden="true">
                  2
                </span>
                <div>
                  <h2 id="step-billing" className="text-lg font-extrabold">Billing details</h2>
                  <p className="text-xs text-navy/65">Used on your receipt. We never store card or bank credentials.</p>
                </div>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field
                  id="billing-name"
                  label="Full name"
                  autoComplete="name"
                  placeholder="Asha Sharma"
                  value={billing.name}
                  onChange={updateBilling("name")}
                  error={billingErrors.name}
                />
                <Field
                  id="billing-email"
                  label="Email for the receipt"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={billing.email}
                  onChange={updateBilling("email")}
                  error={billingErrors.email}
                />
                <Field
                  id="billing-phone"
                  label="Mobile number"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="98765 43210"
                  value={billing.phone}
                  onChange={updateBilling("phone")}
                  error={billingErrors.phone}
                />
                <Field
                  id="billing-gstin"
                  label="GSTIN"
                  optional
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  placeholder="22AAAAA0000A1Z5"
                  value={billing.gstin}
                  onChange={updateBilling("gstin")}
                  error={billingErrors.gstin}
                />
                <Field
                  id="billing-address"
                  label="Street address"
                  autoComplete="street-address"
                  placeholder="Flat 4B, 12 MG Road"
                  value={billing.address}
                  onChange={updateBilling("address")}
                  error={billingErrors.address}
                  className="sm:col-span-2"
                />
                <Field
                  id="billing-city"
                  label="City"
                  autoComplete="address-level2"
                  placeholder="Bengaluru"
                  value={billing.city}
                  onChange={updateBilling("city")}
                  error={billingErrors.city}
                />
                <Field
                  id="billing-state"
                  label="State"
                  autoComplete="address-level1"
                  placeholder="Karnataka"
                  value={billing.state}
                  onChange={updateBilling("state")}
                  error={billingErrors.state}
                />
                <Field
                  id="billing-pin"
                  label="PIN code"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  placeholder="560001"
                  value={billing.pin}
                  onChange={updateBilling("pin")}
                  error={billingErrors.pin}
                />
                <div>
                  <label htmlFor="billing-country" className="block text-xs font-bold text-navy">
                    Country
                  </label>
                  <input
                    id="billing-country"
                    value="India"
                    readOnly
                    className={`mt-1.5 ${inputBase} border-navy bg-mist/70 text-navy/70`}
                  />
                </div>
              </div>
            </section>

            <section className="border-2 border-navy bg-paper p-5 shadow-block-sm sm:p-6" aria-labelledby="step-payment">
              <div className="flex items-baseline gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center border-2 border-navy bg-navy text-xs font-extrabold text-white" aria-hidden="true">
                  3
                </span>
                <div>
                  <h2 id="step-payment" className="text-lg font-extrabold">Payment method</h2>
                  <p className="text-xs text-navy/65">
                    {simulated ? "Choose how you would like to pay." : "You will pay securely in Razorpay — UPI, cards, net banking and wallets."}
                  </p>
                </div>
              </div>

              {simulated ? (
                <>
                  <div className="mt-4 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Payment method">
                    {METHODS.map((option) => {
                      const active = option.id === method;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => chooseMethod(option.id)}
                          disabled={processing}
                          className={`border-2 border-navy p-3 text-left transition-colors disabled:cursor-not-allowed ${
                            active ? "bg-mist shadow-block-sm" : "bg-white hover:bg-mist/60"
                          }`}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-sm font-extrabold">{option.label}</span>
                            <span className={`grid h-4 w-4 shrink-0 place-items-center border-2 border-navy ${active ? "bg-navy" : "bg-white"}`} aria-hidden="true">
                              {active && <span className="h-1.5 w-1.5 bg-signal" />}
                            </span>
                          </span>
                          <span className="mt-1 block text-[11px] leading-snug text-navy/65">{option.hint}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-5">
                    {method === "upi" && (
                      <Field
                        id="pay-vpa"
                        label="UPI ID"
                        placeholder="yourname@okhdfc"
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        value={payment.vpa}
                        onChange={updatePayment("vpa")}
                        error={paymentErrors.vpa}
                        hint="You would normally approve a collect request in your UPI app."
                      />
                    )}
                    {method === "card" && (
                      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px_100px]">
                        <Field
                          id="pay-cardNumber"
                          label="Card number"
                          inputMode="numeric"
                          autoComplete="cc-number"
                          placeholder="4111 1111 1111 1111"
                          value={payment.cardNumber}
                          onChange={updatePayment("cardNumber")}
                          error={paymentErrors.cardNumber}
                        />
                        <Field
                          id="pay-expiry"
                          label="Expiry"
                          inputMode="numeric"
                          autoComplete="cc-exp"
                          placeholder="MM/YY"
                          value={payment.expiry}
                          onChange={updatePayment("expiry")}
                          error={paymentErrors.expiry}
                        />
                        <Field
                          id="pay-cvv"
                          label="CVV"
                          type="password"
                          inputMode="numeric"
                          autoComplete="cc-csc"
                          placeholder="123"
                          maxLength={3}
                          value={payment.cvv}
                          onChange={updatePayment("cvv")}
                          error={paymentErrors.cvv}
                        />
                      </div>
                    )}
                    {method === "netbanking" && (
                      <Field
                        as="select"
                        id="pay-bank"
                        label="Your bank"
                        value={payment.bank}
                        onChange={updatePayment("bank")}
                        error={paymentErrors.bank}
                      >
                        <option value="">Select a bank</option>
                        {BANKS.map((bank) => (
                          <option key={bank} value={bank}>
                            {bank}
                          </option>
                        ))}
                      </Field>
                    )}
                  </div>

                  {paymentMessage && (
                    <p role="alert" className="mt-4 border-2 border-navy bg-danger-soft px-3 py-2 text-sm font-medium">
                      {paymentMessage}
                    </p>
                  )}

                  <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-navy/60">
                    <FaLock size={10} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>
                      Preview build: no real money is charged. Clicking Pay marks this order as paid and adds your credits right away; a receipt is generated for your records.
                    </span>
                  </p>
                </>
              ) : (
                <div className="mt-4 flex items-start gap-3 border-2 border-navy bg-mist p-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center border-2 border-navy bg-white" aria-hidden="true">
                    <FaBuildingColumns size={14} />
                  </span>
                  <div className="text-sm">
                    <p className="font-bold">Razorpay secure checkout</p>
                    <p className="mt-1 text-xs leading-relaxed text-navy/70">
                      Clicking Pay opens Razorpay in a secure window. Your card, UPI or net banking details go directly to Razorpay and are never shared with Deploy.AI.
                    </p>
                  </div>
                </div>
              )}
            </section>
          </form>

          <aside className="border-2 border-navy bg-paper shadow-block-lg lg:sticky lg:top-24" aria-labelledby="order-summary">
            <div className="border-b-2 border-navy bg-navy px-5 py-3">
              <h2 id="order-summary" className="flex items-center gap-2 text-sm font-extrabold text-white">
                <FaRegCreditCard size={13} aria-hidden="true" />
                Order summary
              </h2>
            </div>
            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-base font-extrabold">{plan.name} credit pack</p>
                  <p className="mt-0.5 text-xs text-navy/65">One-time purchase · credits never expire</p>
                </div>
                <span className="border-2 border-navy bg-signal px-2 py-0.5 text-[10px] font-bold">+{Number(plan.credits).toLocaleString("en-IN")} cr</span>
              </div>

              <dl className="mt-4 space-y-2 border-t-2 border-navy/15 pt-4 text-sm">
                <SummaryRow label="Credits" value={Number(plan.credits).toLocaleString("en-IN")} />
                <SummaryRow label="Pack price" value={formatPrice(plan.price, plan.currency)} />
                <SummaryRow label="Taxes" value="Included" />
              </dl>

              <div className="mt-4 flex items-baseline justify-between gap-3 border-t-2 border-navy pt-4">
                <span className="text-sm font-extrabold">Total</span>
                <span className="text-2xl font-extrabold tracking-tight">{total}</span>
              </div>

              <Button
                type="submit"
                form="checkout-form"
                size="lg"
                className="mt-5 w-full"
                disabled={processing}
              >
                {processing ? (
                  <>
                    <span className="h-4 w-4 animate-spin border-2 border-white border-t-transparent" aria-hidden="true" />
                    {simulated ? "Processing payment…" : "Complete payment in Razorpay…"}
                  </>
                ) : (
                  <>
                    <FaLock size={12} aria-hidden="true" />
                    Pay {total}
                  </>
                )}
              </Button>

              {blockedByTestAccount ? (
                <p className="mt-3 text-xs leading-relaxed text-navy/65">Test accounts cannot make payments. Sign in with your own account to continue.</p>
              ) : !config.loading && !available ? (
                <p className="mt-3 text-xs leading-relaxed text-danger">Payments are temporarily unavailable.</p>
              ) : (
                <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-navy/65">
                  <FaLock size={10} className="mt-0.5 shrink-0" aria-hidden="true" />
                  {simulated
                    ? "Credits are added instantly after payment and your receipt is ready to download."
                    : "Credits are added after Razorpay confirms your payment and the receipt is ready to download."}
                </p>
              )}

              <ul className="mt-4 space-y-1.5 border-t-2 border-navy/15 pt-4 text-xs text-navy/75">
                {plan.features.slice(0, 3).map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <span className="font-bold text-cobalt" aria-hidden="true">
                      ▸
                    </span>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>

        <p className="mt-6 text-xs leading-relaxed text-navy/65">
          Need a different pack? Compare all plans on the{" "}
          <Link to="/pricing" className="font-bold text-cobalt underline underline-offset-2">
            pricing page
          </Link>
          . Buying a pack adds its credits on top of your current balance of <strong className="font-bold text-navy">{user?.credit ?? 0}</strong> credits. You can download a receipt now or later from{" "}
          <Link to="/profile" className="font-bold text-cobalt underline underline-offset-2">
            your profile
          </Link>
          .{order?.receiptNo ? ` This order is reserved as ${order.receiptNo}.` : ""}
        </p>
      </main>
      <Footer />
    </div>
  );
}
