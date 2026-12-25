import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  startTestDb,
  stopTestDb,
  clearDb,
  createUser,
  createTestApp,
  loginAgent,
} from "./helpers.js";
import * as paymentsService from "../services/payments.js";
import PaymentOrder from "../model/paymentOrder.js";
import UserDatabase from "../model/user.js";

const KEY_SECRET = "rzp_test_key_secret";
const WEBHOOK_SECRET = "rzp_test_webhook_secret";
let app;
let orderSeq = 0;

function webhookRequest(payload, signature) {
  const raw = JSON.stringify(payload);
  const sig = signature === undefined ? paymentsService.signWebhook(raw, WEBHOOK_SECRET) : signature;
  return request(app)
    .post("/payments/webhook")
    .set("Content-Type", "application/json")
    .set("x-razorpay-signature", sig)
    .send(raw);
}

function capturedEvent(orderId, paymentId, amount = 49900) {
  return {
    entity: "event",
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          id: paymentId,
          order_id: orderId,
          amount,
          currency: "INR",
          status: "captured",
          method: "card",
        },
      },
    },
  };
}

before(async () => {
  await startTestDb();
  app = createTestApp({
    payments: {
      createOrder: async ({ amount, currency, receipt }) => {
        orderSeq += 1;
        return { id: `order_test_${orderSeq}`, amount, currency, receipt };
      },
    },
  });
});

after(async () => {
  await stopTestDb();
});

beforeEach(async () => {
  await clearDb();
  orderSeq = 0;
});

async function setupBuyer({ email = "buyer@example.com", password = "BuyerPass@123", credit = 100 } = {}) {
  await createUser({ email, password, credit });
  const agent = await loginAgent(app, email, password);
  return { agent, user: await UserDatabase.findOne({ email }) };
}

test("creating an order uses the server-side plan price and never exposes secrets", async () => {
  const { agent } = await setupBuyer();

  const pro = await agent.post("/payments/orders").send({ plan: "pro" });
  assert.equal(pro.status, 201);
  assert.equal(pro.body.order.amount, 49900);
  assert.equal(pro.body.order.credits, 500);
  assert.equal(pro.body.order.currency, "INR");
  assert.equal(pro.body.keyId, "rzp_test_key_id");
  assert.equal(pro.body.checkout.key, "rzp_test_key_id");
  assert.equal(pro.body.checkout.order_id, "order_test_1");

  const serialized = JSON.stringify(pro.body);
  assert.ok(!serialized.includes(KEY_SECRET));
  assert.ok(!serialized.includes(WEBHOOK_SECRET));

  const enterprise = await agent.post("/payments/orders").send({ plan: "enterprise" });
  assert.equal(enterprise.status, 201);
  assert.equal(enterprise.body.order.amount, 149900);
  assert.equal(enterprise.body.order.credits, 1400);
});

test("the browser cannot dictate the amount or use an unknown plan", async () => {
  const { agent, user } = await setupBuyer();

  const tampered = await agent.post("/payments/orders").send({ plan: "pro", amount: 1, credits: 999999 });
  assert.equal(tampered.status, 201);
  assert.equal(tampered.body.order.amount, 49900);
  assert.equal(tampered.body.order.credits, 500);

  const unknown = await agent.post("/payments/orders").send({ plan: "free" });
  assert.equal(unknown.status, 400);

  const fake = await agent.post("/payments/orders").send({ plan: "gold" });
  assert.equal(fake.status, 400);

  const fresh = await UserDatabase.findById(user._id);
  assert.equal(fresh.credit, 100);
  assert.equal(fresh.plan, "free");
});

test("verify grants credits once with a valid signature and is idempotent on repeat", async () => {
  const { agent, user } = await setupBuyer();
  await agent.post("/payments/orders").send({ plan: "pro" });

  const signature = paymentsService.signCheckout("order_test_1", "pay_test_1", KEY_SECRET);
  const first = await agent
    .post("/payments/verify")
    .send({ razorpay_order_id: "order_test_1", razorpay_payment_id: "pay_test_1", razorpay_signature: signature });

  assert.equal(first.status, 200);
  assert.equal(first.body.newlyCredited, true);
  assert.equal(first.body.user.credit, 600);
  assert.equal(first.body.user.plan, "pro");
  assert.equal(first.body.order.status, "paid");
  assert.equal(first.body.order.credited, true);

  const repeat = await agent
    .post("/payments/verify")
    .send({ razorpay_order_id: "order_test_1", razorpay_payment_id: "pay_test_1", razorpay_signature: signature });

  assert.equal(repeat.status, 200);
  assert.equal(repeat.body.newlyCredited, false);
  assert.equal(repeat.body.user.credit, 600);

  const fresh = await UserDatabase.findById(user._id);
  assert.equal(fresh.credit, 600);
  assert.equal(fresh.plan, "pro");
});

test("a forged signature adds nothing", async () => {
  const { agent, user } = await setupBuyer();
  await agent.post("/payments/orders").send({ plan: "pro" });

  const wrong = paymentsService.signCheckout("order_test_1", "pay_test_1", "wrong-secret");
  const res = await agent
    .post("/payments/verify")
    .send({ razorpay_order_id: "order_test_1", razorpay_payment_id: "pay_test_1", razorpay_signature: wrong });

  assert.equal(res.status, 400);
  assert.equal(res.body.code, "INVALID_SIGNATURE");

  const fresh = await UserDatabase.findById(user._id);
  assert.equal(fresh.credit, 100);
  assert.equal(fresh.plan, "free");
  const order = await PaymentOrder.findOne({ razorpayOrderId: "order_test_1" });
  assert.equal(order.status, "created");
  assert.equal(order.credited, false);
});

test("another user cannot verify someone else's order", async () => {
  const { agent } = await setupBuyer();
  await agent.post("/payments/orders").send({ plan: "pro" });

  await createUser({ email: "intruder@example.com", password: "IntruderPass@123" });
  const intruder = await loginAgent(app, "intruder@example.com", "IntruderPass@123");
  const signature = paymentsService.signCheckout("order_test_1", "pay_test_1", KEY_SECRET);

  const res = await intruder
    .post("/payments/verify")
    .send({ razorpay_order_id: "order_test_1", razorpay_payment_id: "pay_test_1", razorpay_signature: signature });
  assert.equal(res.status, 403);

  const owner = await UserDatabase.findOne({ email: "buyer@example.com" });
  assert.equal(owner.credit, 100);
});

test("webhook grants credits once, rejects bad signatures and ignores repeats", async () => {
  const { agent, user } = await setupBuyer();
  await agent.post("/payments/orders").send({ plan: "pro" });

  const bad = await webhookRequest(capturedEvent("order_test_1", "pay_wh_1"), "deadbeef");
  assert.equal(bad.status, 400);
  assert.equal((await UserDatabase.findById(user._id)).credit, 100);

  const first = await webhookRequest(capturedEvent("order_test_1", "pay_wh_1"));
  assert.equal(first.status, 200);
  assert.equal((await UserDatabase.findById(user._id)).credit, 600);

  const repeat = await webhookRequest(capturedEvent("order_test_1", "pay_wh_1"));
  assert.equal(repeat.status, 200);
  assert.equal((await UserDatabase.findById(user._id)).credit, 600);

  const signature = paymentsService.signCheckout("order_test_1", "pay_wh_1", KEY_SECRET);
  const verifyAfterWebhook = await agent
    .post("/payments/verify")
    .send({ razorpay_order_id: "order_test_1", razorpay_payment_id: "pay_wh_1", razorpay_signature: signature });
  assert.equal(verifyAfterWebhook.status, 200);
  assert.equal(verifyAfterWebhook.body.newlyCredited, false);
  assert.equal((await UserDatabase.findById(user._id)).credit, 600);

  const fresh = await UserDatabase.findById(user._id);
  assert.equal(fresh.plan, "pro");
});

test("verify and webhook arriving together still grant credits exactly once", async () => {
  const { agent, user } = await setupBuyer();
  await agent.post("/payments/orders").send({ plan: "pro" });

  const paymentId = "pay_race_1";
  const signature = paymentsService.signCheckout("order_test_1", paymentId, KEY_SECRET);

  const [verifyRes, webhookRes] = await Promise.all([
    agent
      .post("/payments/verify")
      .send({ razorpay_order_id: "order_test_1", razorpay_payment_id: paymentId, razorpay_signature: signature }),
    webhookRequest(capturedEvent("order_test_1", paymentId)),
  ]);

  assert.equal(verifyRes.status, 200);
  assert.equal(webhookRes.status, 200);

  const fresh = await UserDatabase.findById(user._id);
  assert.equal(fresh.credit, 600);
  assert.equal(fresh.plan, "pro");
  const order = await PaymentOrder.findOne({ razorpayOrderId: "order_test_1" });
  assert.equal(order.credited, true);
  assert.equal(order.status, "paid");
});

test("order.paid webhook event also settles the order", async () => {
  const { agent, user } = await setupBuyer();
  await agent.post("/payments/orders").send({ plan: "enterprise" });

  const res = await webhookRequest({
    entity: "event",
    event: "order.paid",
    payload: {
      order: { entity: { id: "order_test_1", amount_paid: 149900, currency: "INR", status: "paid" } },
      payment: { entity: { id: "pay_order_paid_1", order_id: "order_test_1", amount: 149900, method: "upi" } },
    },
  });
  assert.equal(res.status, 200);

  const fresh = await UserDatabase.findById(user._id);
  assert.equal(fresh.credit, 1500);
  assert.equal(fresh.plan, "enterprise");
});

test("payment.failed webhook marks the order failed without granting credits", async () => {
  const { agent, user } = await setupBuyer();
  await agent.post("/payments/orders").send({ plan: "pro" });

  const res = await webhookRequest({
    entity: "event",
    event: "payment.failed",
    payload: {
      payment: {
        entity: {
          id: "pay_failed_1",
          order_id: "order_test_1",
          error_description: "Insufficient funds",
        },
      },
    },
  });
  assert.equal(res.status, 200);

  const order = await PaymentOrder.findOne({ razorpayOrderId: "order_test_1" });
  assert.equal(order.status, "failed");
  assert.equal(order.credited, false);
  assert.equal((await UserDatabase.findById(user._id)).credit, 100);
});

test("a webhook whose amount does not match the order does not grant credits", async () => {
  const { agent, user } = await setupBuyer();
  await agent.post("/payments/orders").send({ plan: "pro" });

  const res = await webhookRequest(capturedEvent("order_test_1", "pay_wrong_amount", 100));
  assert.equal(res.status, 200);

  const order = await PaymentOrder.findOne({ razorpayOrderId: "order_test_1" });
  assert.equal(order.status, "failed");
  assert.equal(order.credited, false);
  assert.equal((await UserDatabase.findById(user._id)).credit, 100);
});

test("cancelling an order records the status and payment history is listed", async () => {
  const { agent } = await setupBuyer();
  await agent.post("/payments/orders").send({ plan: "pro" });

  const cancel = await agent.post("/payments/cancel").send({ razorpayOrderId: "order_test_1" });
  assert.equal(cancel.status, 200);
  assert.equal(cancel.body.order.status, "cancelled");

  const history = await agent.get("/payments/history");
  assert.equal(history.status, 200);
  assert.equal(history.body.orders.length, 1);
  assert.equal(history.body.orders[0].status, "cancelled");
  assert.equal(history.body.orders[0].plan, "pro");
});

test("createOrder errors from the gateway are reported without crashing", async () => {
  const failingApp = createTestApp({
    payments: {
      createOrder: async () => {
        const error = new Error("gateway down");
        error.status = 502;
        throw error;
      },
    },
  });
  await createUser({ email: "gateway@example.com", password: "GatewayPass@123" });
  const agent = await loginAgent(failingApp, "gateway@example.com", "GatewayPass@123");
  const res = await agent.post("/payments/orders").send({ plan: "pro" });
  assert.equal(res.status, 502);
  const count = await PaymentOrder.countDocuments();
  assert.equal(count, 0);
});

test("config endpoint exposes only the key id and reports when payments are not configured", async () => {
  const res = await request(app).get("/payments/config");
  assert.equal(res.status, 200);
  assert.equal(res.body.configured, true);
  assert.equal(res.body.keyId, "rzp_test_key_id");
  assert.ok(!JSON.stringify(res.body).includes(KEY_SECRET));
  assert.equal(res.body.currency, "INR");
  assert.equal(res.body.plans.find((p) => p.id === "pro").price, 499);
});
