import { nanoid } from "nanoid";
import * as payments from "../services/payments.js";
import PaymentOrder from "../model/paymentOrder.js";
import { getPlan, isValidPaidPlan, publicPlans } from "../config/plan.js";
import { getRazorpayConfig } from "../config/env.js";
import { publicOrder, publicUser } from "../utils/serialize.js";
import { HttpError } from "../utils/httpError.js";
import UserDatabase from "../model/user.js";

export const getPaymentConfig = (req, res) => {
  const { keyId, keySecret } = getRazorpayConfig();
  res.json({
    configured: Boolean(keyId && keySecret),
    keyId: keyId && keySecret ? keyId : null,
    currency: "INR",
    plans: publicPlans(),
  });
};

export const createOrder = async (req, res, next) => {
  try {
    const planId = String(req.body?.plan || "");
    if (!isValidPaidPlan(planId)) {
      return res.status(400).json({ message: "Choose a valid paid plan (pro or enterprise).", success: false });
    }
    const plan = getPlan(planId);
    const amount = plan.price * 100;
    const receipt = `rcpt_${nanoid(16)}`;
    const paymentService = req.app.locals.payments;

    const razorpayOrder = await paymentService.createOrder({
      amount,
      currency: plan.currency,
      receipt,
      notes: { plan: plan.id, userId: String(req.user._id) },
    });

    const order = await PaymentOrder.create({
      user: req.user._id,
      plan: plan.id,
      amount,
      currency: plan.currency,
      credits: plan.credits,
      receipt,
      razorpayOrderId: razorpayOrder.id,
    });

    const { keyId } = getRazorpayConfig();
    return res.status(201).json({
      success: true,
      order: publicOrder(order),
      keyId,
      checkout: {
        key: keyId,
        order_id: razorpayOrder.id,
        amount,
        currency: plan.currency,
        name: "Deploy.AI",
        description: `${plan.name} plan — ${plan.credits} credits`,
      },
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ message: error.message, success: false, code: error.code });
    }
    return next(error);
  }
};

export const verifyPayment = async (req, res, next) => {
  try {
    const { razorpay_order_id: razorpayOrderId, razorpay_payment_id: razorpayPaymentId, razorpay_signature: signature } = req.body || {};
    if (!razorpayOrderId || !razorpayPaymentId || !signature) {
      return res.status(400).json({ message: "Missing payment verification fields.", success: false });
    }

    const order = await PaymentOrder.findOne({ razorpayOrderId });
    if (!order) {
      return res.status(404).json({ message: "Payment order not found.", success: false });
    }
    if (String(order.user) !== String(req.user._id)) {
      return res.status(403).json({ message: "This payment order belongs to another account.", success: false });
    }

    const { keySecret } = getRazorpayConfig();
    const valid = payments.verifyCheckoutSignature({ orderId: razorpayOrderId, paymentId: razorpayPaymentId, signature, keySecret });
    if (!valid) {
      return res.status(400).json({ message: "Payment verification failed. No credits were added.", success: false, code: "INVALID_SIGNATURE" });
    }

    const result = await payments.settleOrder({
      razorpayOrderId,
      razorpayPaymentId,
      signature,
    });
    const user = await UserDatabase.findById(req.user._id);

    return res.json({
      success: true,
      newlyCredited: result.newlyCredited,
      message: result.newlyCredited ? "Payment verified and credits added." : "This payment was already verified.",
      order: publicOrder(result.order),
      user: publicUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

export const cancelPayment = async (req, res, next) => {
  try {
    const { razorpayOrderId } = req.body || {};
    if (!razorpayOrderId) {
      return res.status(400).json({ message: "razorpayOrderId is required.", success: false });
    }
    const order = await PaymentOrder.findOne({ razorpayOrderId, user: req.user._id });
    if (!order) return res.status(404).json({ message: "Payment order not found.", success: false });
    await payments.cancelOrder(order);
    return res.json({ success: true, order: publicOrder(order) });
  } catch (error) {
    return next(error);
  }
};

export const paymentHistory = async (req, res, next) => {
  try {
    const orders = await PaymentOrder.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
    return res.json({ orders: orders.map(publicOrder) });
  } catch (error) {
    return next(error);
  }
};

export const webhook = async (req, res) => {
  try {
    const { webhookSecret } = getRazorpayConfig();
    if (!webhookSecret) {
      return res.status(503).json({ message: "Webhook secret is not configured." });
    }

    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(typeof req.body === "string" ? req.body : "");
    const header = req.headers["x-razorpay-signature"];
    const signature = Array.isArray(header) ? header[0] : header;

    if (!payments.verifyWebhookSignature(rawBody, signature, webhookSecret)) {
      return res.status(400).json({ message: "Invalid webhook signature." });
    }

    let event;
    try {
      event = JSON.parse(rawBody.toString("utf8"));
    } catch {
      return res.status(400).json({ message: "Invalid webhook payload." });
    }

    const type = event?.event;

    if (type === "payment.captured" || type === "order.paid") {
      const payment = event?.payload?.payment?.entity || {};
      const orderEntity = event?.payload?.order?.entity || {};
      const razorpayOrderId = payment.order_id || orderEntity.id;

      if (razorpayOrderId) {
        const existing = await PaymentOrder.findOne({ razorpayOrderId });
        if (existing) {
          const paidAmount = Number(payment.amount ?? orderEntity.amount_paid ?? orderEntity.amount);
          if (Number.isFinite(paidAmount) && paidAmount !== existing.amount) {
            await payments.markOrderFailed(razorpayOrderId, "Webhook amount did not match the order amount.", payment.id || null);
          } else {
            await payments.settleOrder({
              razorpayOrderId,
              razorpayPaymentId: payment.id || null,
              paymentMethod: payment.method || null,
            });
          }
        }
      }
    } else if (type === "payment.failed") {
      const payment = event?.payload?.payment?.entity || {};
      if (payment.order_id) {
        await payments.markOrderFailed(payment.order_id, payment.error_description || "Payment failed.", payment.id || null);
      }
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error("Razorpay webhook error:", error?.message || error);
    return res.status(500).json({ received: false });
  }
};
