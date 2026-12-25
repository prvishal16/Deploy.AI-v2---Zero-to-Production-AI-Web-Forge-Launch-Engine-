export const PLAN_IDS = ["free", "pro", "enterprise"];
export const PAID_PLAN_IDS = ["pro", "enterprise"];

export const PLANS = {
  free: {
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
  pro: {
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
  enterprise: {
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
};

export const CREDIT_COSTS = {
  generate: 50,
  edit: 25,
};

export const TEST_ACCOUNT_LIMITS = {
  perAccountPerDay: 20,
  perIpPerDay: 30,
};

export function getPlan(planId) {
  return PLANS[planId] || null;
}

export function isValidPaidPlan(planId) {
  return PAID_PLAN_IDS.includes(planId);
}

export function planHasFullSamples(planId) {
  return planId === "pro" || planId === "enterprise";
}

export function publicPlans() {
  return PLAN_IDS.map((id) => {
    const plan = PLANS[id];
    return {
      id: plan.id,
      name: plan.name,
      price: plan.price,
      currency: plan.currency,
      credits: plan.credits,
      sampleLimit: plan.sampleLimit,
      summary: plan.summary,
      features: plan.features,
    };
  });
}

export { CREDIT_COSTS as CREDIT_COST };
