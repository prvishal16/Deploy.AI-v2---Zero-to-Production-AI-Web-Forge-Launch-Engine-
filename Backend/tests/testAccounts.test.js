import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  startTestDb,
  stopTestDb,
  clearDb,
  createUser,
  createTestApp,
  loginAgent,
  postSSE,
  sseEvent,
  jsonBody,
  DEFAULT_HTML,
} from "./helpers.js";
import * as paymentsService from "../services/payments.js";
import UserDatabase from "../model/user.js";
import Website from "../model/website.js";
import { TEST_ACCOUNT_LIMITS } from "../config/plan.js";

let app;
let createOrderCalls = 0;

before(async () => {
  await startTestDb();
  app = createTestApp({
    payments: {
      createOrder: async () => {
        createOrderCalls += 1;
        return { id: "order_test_acct" };
      },
    },
  });
});

after(async () => {
  await stopTestDb();
});

beforeEach(async () => {
  await clearDb();
  createOrderCalls = 0;
});

async function makeTestAccount(plan = "pro", email = "pro@deploy.ai", credit) {
  const user = await createUser({
    email,
    password: "DemoPro@123",
    name: "Pro Demo",
    plan,
    isTestAccount: true,
    ...(credit !== undefined ? { credit } : {}),
  });
  const agent = await loginAgent(app, email, "DemoPro@123");
  return { user, agent };
}

test("test accounts can generate, publish and pay in test mode, while seeded projects stay read-only", async () => {
  const { user, agent } = await makeTestAccount("pro", "pro@deploy.ai");

  const generated = await postSSE(agent, "/website/generate", { prompt: "A one page site for a plant shop" });
  const done = sseEvent(generated, "done");
  assert.ok(done, "test account should be able to generate within daily limit");
  const newSiteId = done.data.websiteId;

  const publish = await agent.post(`/website/${newSiteId}/deploy`);
  assert.equal(publish.status, 200);
  assert.equal(publish.body.deployed, true);
  assert.equal(publish.body.success, true);
  assert.match(publish.body.url, /\/site\//);
  assert.ok(publish.body.slug);

  const legacyPublish = await agent.get(`/website/deploy/${newSiteId}`);
  assert.equal(legacyPublish.status, 200);
  assert.equal(legacyPublish.body.deployed, true);

  const publicSite = await agent.get(`/website/public/${publish.body.slug}`);
  assert.equal(publicSite.status, 200);
  assert.match(publicSite.body.code, /<!DOCTYPE html>/i);

  const seeded = await Website.create({
    user: user._id,
    title: "Seeded sample",
    latestcode: DEFAULT_HTML,
    slug: "seeded-sample-1",
    seeded: true,
    versions: [{ code: DEFAULT_HTML, note: "Seeded sample" }],
  });
  const seededId = String(seeded._id);

  const viewed = await agent.get(`/website/getwebsite/${seededId}`);
  assert.equal(viewed.status, 200);

  const editTitle = await agent.put(`/website/${seededId}`).send({ title: "Changed" });
  assert.equal(editTitle.status, 403);
  assert.equal(editTitle.body.code, "READ_ONLY");

  const editCode = await agent.put(`/website/${seededId}`).send({ code: DEFAULT_HTML + " " });
  assert.equal(editCode.status, 403);

  const deleteSeeded = await agent.delete(`/website/${seededId}`);
  assert.equal(deleteSeeded.status, 403);
  assert.equal(deleteSeeded.body.code, "READ_ONLY");

  const seededDeploy = await agent.post(`/website/${seededId}/deploy`);
  assert.equal(seededDeploy.status, 403);
  assert.equal(seededDeploy.body.code, "READ_ONLY");

  const aiEdit = await postSSE(agent, `/website/update/${seededId}`, { prompt: "Change the title" });
  assert.equal(aiEdit.status, 403);
  assert.equal(jsonBody(aiEdit).code, "READ_ONLY");

  const versionId = String(seeded.versions[0]._id);
  const restore = await agent.post(`/website/${seededId}/restore`).send({ versionId });
  assert.equal(restore.status, 403);

  const stillThere = await Website.findById(seededId);
  assert.ok(stillThere);
  assert.equal(stillThere.latestcode, DEFAULT_HTML);

  const order = await agent.post("/payments/orders").send({ plan: "pro" });
  assert.equal(order.status, 201);
  assert.equal(createOrderCalls, 1);
  assert.equal(order.body.order.razorpayOrderId, "order_test_acct");
  assert.equal(order.body.order.amount, 49900);
  assert.equal(order.body.order.credits, 500);

  const sig = paymentsService.signCheckout("order_test_acct", "pay_test_acct", "rzp_test_key_secret");
  const verify = await agent.post("/payments/verify").send({
    razorpay_order_id: "order_test_acct",
    razorpay_payment_id: "pay_test_acct",
    razorpay_signature: sig,
  });
  assert.equal(verify.status, 200);
  assert.equal(verify.body.newlyCredited, true);
  assert.equal(verify.body.user.credit, 500 - 50 + 500);

  const repeat = await agent.post("/payments/verify").send({
    razorpay_order_id: "order_test_acct",
    razorpay_payment_id: "pay_test_acct",
    razorpay_signature: sig,
  });
  assert.equal(repeat.status, 200);
  assert.equal(repeat.body.newlyCredited, false);

  const fresh = await UserDatabase.findById(user._id);
  assert.equal(fresh.credit, 500 - 50 + 500);
});

test("test accounts have a daily AI limit per account", async () => {
  const limit = TEST_ACCOUNT_LIMITS.perAccountPerDay;
  const { user, agent } = await makeTestAccount("pro", "pro@deploy.ai", 10000);
  const { default: AiUsage } = await import("../model/aiUsage.js");
  const { utcDay } = await import("../services/credits.js");

  await AiUsage.create({ key: `user:${user._id}`, day: utcDay(), count: limit - 1 });

  const ok = await postSSE(agent, "/website/generate", { prompt: "One more within the limit" });
  assert.ok(sseEvent(ok, "done"), "request at the limit should succeed");

  const blocked = await postSSE(agent, "/website/generate", { prompt: "One request too many" });
  assert.equal(blocked.status, 429);
  const body = jsonBody(blocked);
  assert.equal(body.code, "TEST_DAILY_LIMIT");
  assert.match(body.message, /daily AI limit/i);

  const fresh = await UserDatabase.findById(user._id);
  assert.equal(fresh.credit, 10000 - 50);
  assert.equal(await Website.countDocuments({ user: user._id }), 1);
});

test("test-account AI usage is also capped per IP across accounts", async () => {
  const perIp = TEST_ACCOUNT_LIMITS.perIpPerDay;
  const { utcDay, enforceTestDailyLimit } = await import("../services/credits.js");
  const AiUsage = await import("../model/aiUsage.js");

  const user = await createUser({
    email: "ip-cap@deploy.ai",
    password: "DemoPro@123",
    name: "IP Cap",
    plan: "pro",
    isTestAccount: true,
    credit: 10000,
  });

  await AiUsage.default.create({ key: "ip:127.0.0.1", day: utcDay(), count: perIp });

  await assert.rejects(
    () => enforceTestDailyLimit(user, "127.0.0.1"),
    (error) => error.status === 429 && error.code === "TEST_IP_DAILY_LIMIT",
  );

  const fresh = await UserDatabase.findById(user._id);
  assert.equal(fresh.credit, 10000);
  assert.equal(await Website.countDocuments({ user: user._id }), 0);
});

test("a failed test-account generation still refunds the credit", async () => {
  const failingApp = createTestApp({
    streamCompletion: async function* failing() {
      throw new Error("boom");
    },
  });
  const user = await createUser({ email: "fail-test@deploy.ai", password: "DemoPro@123", plan: "pro", isTestAccount: true });
  const agent = await loginAgent(failingApp, "fail-test@deploy.ai", "DemoPro@123");

  const res = await postSSE(agent, "/website/generate", { prompt: "A site that will fail to generate" });
  const error = sseEvent(res, "error");
  assert.ok(error);
  assert.equal(error.data.remainingCredit, 500);

  const fresh = await UserDatabase.findById(user._id);
  assert.equal(fresh.credit, 500);
});
