import express from "express";
import { isAuthenticated } from "../middleware/auth.js";
import { paymentLimiter } from "../middleware/rateLimit.js";
import {
  cancelPayment,
  createOrder,
  getPaymentConfig,
  paymentHistory,
  verifyPayment,
} from "../controller/payments.js";

const paymentRoutes = express.Router();

paymentRoutes.get("/config", getPaymentConfig);
paymentRoutes.post("/orders", isAuthenticated, paymentLimiter, createOrder);
paymentRoutes.post("/verify", isAuthenticated, paymentLimiter, verifyPayment);
paymentRoutes.post("/cancel", isAuthenticated, cancelPayment);
paymentRoutes.get("/history", isAuthenticated, paymentHistory);

export default paymentRoutes;
