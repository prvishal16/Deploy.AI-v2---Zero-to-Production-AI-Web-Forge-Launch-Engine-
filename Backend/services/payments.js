import crypto from "node:crypto";
import { getRazorpayConfig } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";
import PaymentOrder from "../model/paymentOrder.js";
import UserDatabase from "../model/user.js";

function safeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signCheckout(orderId, paymentId, keySecret) {
  return crypto.createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
}

export function verifyCheckoutSignature({ orderId, paymentId, signature, keySecret }) {
  if (!orderId || !paymentId || !signature || !keySecret) return false;
  return safeEqualHex(signCheckout(orderId, paymentId, keySecret), signature);
}

export function signWebhook(rawBody, webhookSecret) {
  return crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
}

export function verifyWebhookSignature(rawBody, signature, webhookSecret) {
  if (!rawBody || !signature || !webhookSecret) return false;
  return safeEqualHex(signWebhook(rawBody, webhookSecret), signature);
}

export async function createRazorpayOrder({ amount, currency, receipt, notes }) {
  const { keyId, keySecret } = getRazorpayConfig();
  if (!keyId || !keySecret) {
    throw new HttpError(
      503,
      "Payments are not configured yet. Add Razorpay test keys (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) to the backend.",
      "PAYMENTS_NOT_CONFIGURED",
    );
  }

  let response;
  try {
    response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ amount, currency, receipt, notes }),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new HttpError(502, "Could not reach Razorpay. Please try again.", "PAYMENT_GATEWAY_UNREACHABLE");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.id) {
    throw new HttpError(
      502,
      "Razorpay could not create the order. Check the test keys on the server and try again.",
      "PAYMENT_GATEWAY_ERROR",
    );
  }
  return data;
}

/**
 * Idempotent settlement: the first caller (browser verify or webhook) atomically
 * flips `credited` from false to true and adds the credits. Any later or
 * concurrent caller sees credited=true and changes nothing.
 */
export async function settleOrder({ razorpayOrderId, razorpayPaymentId = null, signature = null, paymentMethod = null }) {
  const order = await PaymentOrder.findOne({ razorpayOrderId });
  if (!order) return null;

  const now = new Date();
  const update = {
    credited: true,
    creditedAt: now,
    status: "paid",
    paidAt: order.paidAt || now,
  };
  if (razorpayPaymentId) update.razorpayPaymentId = razorpayPaymentId;
  if (signature) update.razorpaySignature = signature;
  if (paymentMethod) update.paymentMethod = paymentMethod;

  let claimed;
  try {
    claimed = await PaymentOrder.findOneAndUpdate(
      { _id: order._id, credited: false },
      { $set: update },
      { returnDocument: "after" },
    );
  } catch (error) {
    if (error?.code === 11000) {
      const existing = await PaymentOrder.findById(order._id);
      return { order: existing, newlyCredited: false };
    }
    throw error;
  }

  if (!claimed) {
    const current = await PaymentOrder.findById(order._id);
    if (current && current.status !== "paid") {
      current.status = "paid";
      if (!current.paidAt) current.paidAt = now;
      await current.save();
    }
    return { order: current || order, newlyCredited: false };
  }

  try {
    const user = await UserDatabase.findOneAndUpdate(
      { _id: claimed.user },
      { $inc: { credit: claimed.credits }, $set: { plan: claimed.plan } },
      { returnDocument: "after" },
    );
    if (!user) throw new Error("Order user no longer exists");
    return { order: claimed, newlyCredited: true, user };
  } catch (error) {
    await PaymentOrder.updateOne({ _id: claimed._id }, { $set: { credited: false, creditedAt: null } });
    throw error;
  }
}

export async function markOrderFailed(razorpayOrderId, reason, paymentId = null) {
  const update = { status: "failed", failureReason: String(reason || "Payment failed.").slice(0, 300) };
  if (paymentId) update.razorpayPaymentId = paymentId;
  await PaymentOrder.findOneAndUpdate(
    { razorpayOrderId, credited: false, status: { $ne: "paid" } },
    { $set: update },
  );
}

export async function cancelOrder(order) {
  if (order.credited || order.status === "paid") return order;
  order.status = "cancelled";
  await order.save();
  return order;
}
