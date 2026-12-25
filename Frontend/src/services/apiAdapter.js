import { api, streamEvents } from "../api.js";
import { PLANS } from "../config/plan.js";

export const publicPlans = PLANS.map((plan) => ({
  id: plan.id,
  name: plan.name,
  price: plan.price,
  currency: plan.currency,
  credits: plan.credits,
  sampleLimit: plan.sampleLimit,
  summary: plan.summary,
  features: plan.features,
}));

export const apiServices = {
  mode: "live",
  auth: {
    login: async ({ email, password }) => {
      const res = await api.post("/auth/login", { email: email.trim(), password });
      return res.data;
    },
    register: async ({ name, email, password }) => {
      const res = await api.post("/auth/register", { name, email: email.trim(), password });
      return res.data;
    },
    google: async ({ idToken }) => {
      const res = await api.post("/auth/google", { idToken });
      return res.data;
    },
    me: async () => {
      const res = await api.get("/auth/me");
      return res.data;
    },
    logout: async () => {
      const res = await api.post("/auth/logout");
      return res.data;
    },
  },
  sites: {
    list: async () => {
      const res = await api.get("/website/getall");
      return res.data;
    },
    get: async (id) => {
      const res = await api.get(`/website/getwebsite/${encodeURIComponent(id)}`);
      return res.data;
    },
    update: async (id, patch) => {
      const res = await api.put(`/website/${encodeURIComponent(id)}`, patch);
      return res.data;
    },
    remove: async (id) => {
      const res = await api.delete(`/website/${encodeURIComponent(id)}`);
      return res.data;
    },
    duplicate: async (id) => {
      const res = await api.post(`/website/${encodeURIComponent(id)}/duplicate`);
      return res.data;
    },
    deploy: async (id) => {
      const res = await api.post(`/website/${encodeURIComponent(id)}/deploy`);
      return res.data;
    },
    unpublish: async (id) => {
      const res = await api.post(`/website/${encodeURIComponent(id)}/unpublish`);
      return res.data;
    },
    versions: async (id) => {
      const res = await api.get(`/website/${encodeURIComponent(id)}/versions`);
      return res.data;
    },
    version: async (id, versionId) => {
      const res = await api.get(`/website/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}`);
      return res.data;
    },
    restore: async (id, { versionId }) => {
      const res = await api.post(`/website/${encodeURIComponent(id)}/restore`, { versionId });
      return res.data;
    },
    publicSite: async (slug) => {
      const res = await api.get(`/website/public/${encodeURIComponent(slug)}`);
      return res.data;
    },
  },
  ai: {
    generate: ({ prompt, style, signal, onEvent }) =>
      streamEvents("/website/generate", { body: { prompt, style: style || undefined }, signal, onEvent }),
    update: (id, { prompt, signal, onEvent }) =>
      streamEvents(`/website/update/${encodeURIComponent(id)}`, { body: { prompt }, signal, onEvent }),
  },
  payments: {
    config: async () => {
      const res = await api.get("/payments/config");
      return res.data;
    },
    history: async () => {
      const res = await api.get("/payments/history");
      return res.data;
    },
    createOrder: async (planId, { billing } = {}) => {
      const res = await api.post("/payments/orders", { plan: planId, billing });
      return res.data;
    },
    verify: async (payload) => {
      const res = await api.post("/payments/verify", payload);
      return res.data;
    },
    cancel: async (razorpayOrderId) => {
      const res = await api.post("/payments/cancel", { razorpayOrderId });
      return res.data;
    },
  },
  templates: {
    list: async () => {
      const res = await api.get("/templates");
      return res.data;
    },
    get: async (id) => {
      const res = await api.get(`/templates/${encodeURIComponent(id)}`);
      return res.data;
    },
    download: async (id) => {
      const res = await api.get(`/templates/${encodeURIComponent(id)}/download`, { responseType: "blob" });
      return res.data;
    },
  },
};
