import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/Auth.js";
import userRoutes from "./routes/User.js";
import websiteRoutes from "./routes/website.js";
import paymentRoutes from "./routes/payments.js";
import templateRoutes from "./routes/templates.js";
import { webhook as paymentsWebhook } from "./controller/payments.js";
import { streamCompletion, aiProviderConfigured } from "./config/openRouter.js";
import * as defaultPayments from "./services/payments.js";
import { getClientUrls } from "./config/env.js";
import { CREDIT_COSTS, publicPlans } from "./config/plan.js";
import { errorHandler, notFound } from "./middleware/error.js";

export function createApp(options = {}) {
  const app = express();
  app.disable("x-powered-by");

  if (
    process.env.TRUST_PROXY === "1" ||
    (process.env.NODE_ENV === "production" && process.env.TRUST_PROXY !== "0")
  ) {
    app.set("trust proxy", 1);
  }

  app.locals.ai = options.ai || { streamCompletion, available: aiProviderConfigured() };
  app.locals.payments = options.payments || defaultPayments;
  app.locals.templateRoot = options.templateRoot || undefined;

  // Razorpay signs the raw request body, so the webhook is mounted before express.json().
  app.post("/payments/webhook", express.raw({ type: "application/json", limit: "1mb" }), paymentsWebhook);

  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  const allowedOrigins = getClientUrls();
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        const error = new Error("Origin not allowed by CORS");
        error.name = "CorsError";
        return callback(error);
      },
      credentials: true,
    }),
  );

  app.get("/health", (req, res) => res.json({ ok: true, service: "deploy-ai-api" }));
  app.get("/plans", (req, res) => res.json({ plans: publicPlans(), creditCosts: CREDIT_COSTS }));

  app.use("/auth", authRoutes);
  app.use("/user", userRoutes);
  app.use("/website", websiteRoutes);
  app.use("/payments", paymentRoutes);
  app.use("/templates", templateRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
