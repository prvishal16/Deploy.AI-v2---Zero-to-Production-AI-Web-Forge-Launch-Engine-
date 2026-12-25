export const PLANS = [
  {
    id: "free",
    name: "Free",
    price: 0,
    currency: "INR",
    credits: 100,
    sampleLimit: 12,
    summary: "Try the whole loop: describe a page, refine it and publish a link.",
    features: [
      "100 credits on sign-up",
      "50 credits per generated website",
      "25 credits per AI edit",
      "12 single-page samples",
      "Publish shareable links",
      "Editor with version history and HTML download",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: 499,
    currency: "INR",
    credits: 500,
    sampleLimit: 36,
    summary: "More credits and all 24 multi-file project samples.",
    features: [
      "500 credits",
      "All 36 samples, including 24 multi-file projects",
      "Download sample projects as ZIP",
      "Everything in Free",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: 1499,
    currency: "INR",
    credits: 1400,
    sampleLimit: 36,
    summary: "The largest credit bundle for teams shipping many sites.",
    features: [
      "1,400 credits",
      "All 36 samples, including 24 multi-file projects",
      "Download sample projects as ZIP",
      "Everything in Pro",
    ],
  },
];

export const CREDIT_COSTS = {
  generate: 50,
  edit: 25,
};

export const TEST_ACCOUNT_LIMITS = {
  perAccountPerDay: 20,
  perIpPerDay: 30,
};

export const TEST_ACCOUNTS = [
  {
    id: "free",
    label: "Free test account",
    email: import.meta.env.VITE_TEST_FREE_EMAIL || "free@deploy.ai",
    password: import.meta.env.VITE_TEST_FREE_PASSWORD || "DemoFree@123",
    plan: "free",
    credits: 100,
  },
  {
    id: "pro",
    label: "Pro test account",
    email: import.meta.env.VITE_TEST_PRO_EMAIL || "pro@deploy.ai",
    password: import.meta.env.VITE_TEST_PRO_PASSWORD || "DemoPro@123",
    plan: "pro",
    credits: 500,
  },
];

export function getPlan(planId) {
  return PLANS.find((plan) => plan.id === planId) || PLANS[0];
}

export function planHasFullSamples(planId) {
  return planId === "pro" || planId === "enterprise";
}

export function formatPrice(amount, currency = "INR") {
  if (currency === "INR") return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount || 0);
}

export function formatDate(value, options = { month: "short", day: "numeric", year: "numeric" }) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", options);
}
