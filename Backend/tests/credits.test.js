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
  htmlGenerator,
  DEFAULT_HTML,
} from "./helpers.js";
import { chargeCredits } from "../services/credits.js";
import { CREDIT_COSTS } from "../config/plan.js";

const EMAIL = "builder@example.com";
const PASSWORD = "TestPass@123";
let app;
let nextHtml = DEFAULT_HTML;
let shouldFail = false;

before(async () => {
  await startTestDb();
  app = createTestApp({
    streamCompletion: async function* testStream() {
      if (shouldFail) throw new Error("provider exploded");
      nextHtml = nextHtml || DEFAULT_HTML;
      yield* htmlGenerator(nextHtml)();
    },
  });
});

after(async () => {
  await stopTestDb();
});

beforeEach(async () => {
  await clearDb();
  nextHtml = DEFAULT_HTML;
  shouldFail = false;
});

test("generate streams the page and charges 50 credits exactly once", async () => {
  const { default: UserDatabase } = await import("../model/user.js");
  const { default: Website } = await import("../model/website.js");
  await createUser({ email: EMAIL, password: PASSWORD, credit: 100 });
  const agent = await loginAgent(app, EMAIL, PASSWORD);

  const res = await postSSE(agent, "/website/generate", { prompt: "A landing page for a bike repair shop" });

  assert.equal(res.status, 200);
  assert.match(res.headers["content-type"], /text\/event-stream/);
  assert.ok(sseEvent(res, "delta"), "expected delta events");
  const done = sseEvent(res, "done");
  assert.ok(done, "expected a done event");
  assert.equal(done.data.remainingCredit, 100 - CREDIT_COSTS.generate);
  assert.equal(done.data.code, DEFAULT_HTML);

  const user = await UserDatabase.findOne({ email: EMAIL });
  assert.equal(user.credit, 50);

  const site = await Website.findById(done.data.websiteId);
  assert.equal(site.latestcode, DEFAULT_HTML);
  assert.equal(site.converasation.length, 2);
  assert.equal(site.versions.length, 1);
  assert.equal(site.user.toString(), String(user._id));
});

test("insufficient credits returns 402, does not stream, and never goes negative", async () => {
  const { default: UserDatabase } = await import("../model/user.js");
  await createUser({ email: EMAIL, password: PASSWORD, credit: 30 });
  const agent = await loginAgent(app, EMAIL, PASSWORD);

  const res = await postSSE(agent, "/website/generate", { prompt: "A landing page for a bike repair shop" });

  assert.equal(res.status, 402);
  const body = jsonBody(res);
  assert.equal(body.code, "INSUFFICIENT_CREDITS");
  assert.match(body.message, /30/);

  const user = await UserDatabase.findOne({ email: EMAIL });
  assert.equal(user.credit, 30);
});

test("a failed generation refunds the credits and reports an SSE error", async () => {
  const { default: UserDatabase } = await import("../model/user.js");
  await createUser({ email: EMAIL, password: PASSWORD, credit: 100 });
  const agent = await loginAgent(app, EMAIL, PASSWORD);
  shouldFail = true;

  const res = await postSSE(agent, "/website/generate", { prompt: "A landing page for a bike repair shop" });

  assert.equal(res.status, 200);
  const error = sseEvent(res, "error");
  assert.ok(error, "expected an error event");
  assert.equal(error.data.code, "GENERATION_FAILED");
  assert.match(error.data.message, /refunded/i);
  assert.equal(error.data.remainingCredit, 100);

  const user = await UserDatabase.findOne({ email: EMAIL });
  assert.equal(user.credit, 100);
});

test("credits are charged atomically and concurrent charges cannot overdraw", async () => {
  const { default: UserDatabase } = await import("../model/user.js");
  const user = await createUser({ email: EMAIL, password: PASSWORD, credit: 50 });

  const results = await Promise.all([chargeCredits(user._id, 50), chargeCredits(user._id, 50)]);
  const successes = results.filter(Boolean);

  assert.equal(successes.length, 1);
  const fresh = await UserDatabase.findById(user._id);
  assert.equal(fresh.credit, 0);
});

test("prompt validation rejects empty and oversized prompts before charging", async () => {
  const { default: UserDatabase } = await import("../model/user.js");
  await createUser({ email: EMAIL, password: PASSWORD, credit: 100 });
  const agent = await loginAgent(app, EMAIL, PASSWORD);

  const empty = await postSSE(agent, "/website/generate", { prompt: "   " });
  assert.equal(empty.status, 400);
  assert.equal(jsonBody(empty).code, "PROMPT_REQUIRED");

  const huge = await postSSE(agent, "/website/generate", { prompt: "x".repeat(2500) });
  assert.equal(huge.status, 400);
  assert.equal(jsonBody(huge).code, "PROMPT_TOO_LONG");

  const user = await UserDatabase.findOne({ email: EMAIL });
  assert.equal(user.credit, 100);
});

test("an AI edit charges 25, versions the previous code, returns previousCode, and the diff is real", async () => {
  const { default: UserDatabase } = await import("../model/user.js");
  const { default: Website } = await import("../model/website.js");
  const user = await createUser({ email: EMAIL, password: PASSWORD, credit: 100 });
  const site = await Website.create({
    user: user._id,
    title: "Bike shop",
    latestcode: DEFAULT_HTML,
    slug: "bikeshop01",
    converasation: [{ role: "user", content: "initial" }],
    versions: [{ code: DEFAULT_HTML, note: "Initial generation" }],
  });
  const agent = await loginAgent(app, EMAIL, PASSWORD);

  const updatedHtml =
    '<!DOCTYPE html><html lang="en"><body><h1>Bike Shop — Open Late</h1><p>A longer updated page for the edit test case.</p></body></html>';
  nextHtml = updatedHtml;

  const res = await postSSE(agent, `/website/update/${site._id}`, { prompt: "Change the headline" });

  assert.equal(res.status, 200);
  const done = sseEvent(res, "done");
  assert.ok(done, "expected a done event");
  assert.equal(done.data.code, updatedHtml);
  assert.equal(done.data.previousCode, DEFAULT_HTML);
  assert.equal(done.data.remainingCredit, 100 - CREDIT_COSTS.edit);

  const fresh = await Website.findById(site._id);
  assert.equal(fresh.latestcode, updatedHtml);
  assert.equal(fresh.versions.length, 2);
  assert.equal(fresh.versions[0].code, DEFAULT_HTML);
  assert.equal(fresh.versions[1].code, updatedHtml);
  assert.equal(fresh.converasation.length, 3);

  const freshUser = await UserDatabase.findById(user._id);
  assert.equal(freshUser.credit, 75);
});

test("a failed edit refunds credits and leaves the site unchanged", async () => {
  const { default: UserDatabase } = await import("../model/user.js");
  const { default: Website } = await import("../model/website.js");
  const user = await createUser({ email: EMAIL, password: PASSWORD, credit: 60 });
  const site = await Website.create({
    user: user._id,
    title: "Bike shop",
    latestcode: DEFAULT_HTML,
    slug: "bikeshop02",
    versions: [{ code: DEFAULT_HTML, note: "Initial generation" }],
  });
  const agent = await loginAgent(app, EMAIL, PASSWORD);
  shouldFail = true;

  const res = await postSSE(agent, `/website/update/${site._id}`, { prompt: "Change the headline" });

  const error = sseEvent(res, "error");
  assert.ok(error);
  assert.match(error.data.message, /refunded/i);
  assert.equal(error.data.remainingCredit, 60);

  const fresh = await Website.findById(site._id);
  assert.equal(fresh.latestcode, DEFAULT_HTML);
  assert.equal(fresh.versions.length, 1);

  const freshUser = await UserDatabase.findById(user._id);
  assert.equal(freshUser.credit, 60);
});

test("manual saves update the draft version instead of flooding history, and restore brings back old code", async () => {
  const { default: UserDatabase } = await import("../model/user.js");
  const { default: Website } = await import("../model/website.js");
  const user = await createUser({ email: EMAIL, password: PASSWORD, credit: 100 });
  const agent = await loginAgent(app, EMAIL, PASSWORD);
  const site = await Website.create({
    user: user._id,
    title: "Site",
    latestcode: DEFAULT_HTML,
    slug: "manual0001",
    versions: [{ code: DEFAULT_HTML, note: "Initial generation" }],
  });

  const first = await agent.put(`/website/${site._id}`).send({ code: "<!DOCTYPE html><html><body>Draft one</body></html>" });
  assert.equal(first.status, 200);
  const second = await agent.put(`/website/${site._id}`).send({ code: "<!DOCTYPE html><html><body>Draft two</body></html>" });
  assert.equal(second.status, 200);

  const versionsRes = await agent.get(`/website/${site._id}/versions`);
  assert.equal(versionsRes.status, 200);
  const versions = versionsRes.body.versions;
  assert.equal(versions.length, 2);
  assert.equal(versions[0].note, "Manual edit");

  const restored = await agent.post(`/website/${site._id}/restore`).send({ versionId: versions[1]._id });
  assert.equal(restored.status, 200);
  assert.equal(restored.body.code, DEFAULT_HTML);

  const fresh = await Website.findById(site._id);
  assert.equal(fresh.latestcode, DEFAULT_HTML);
  assert.equal(fresh.versions.length, 3);
  assert.match(fresh.versions[2].note, /Restored/);

  const freshUser = await UserDatabase.findById(user._id);
  assert.equal(freshUser.credit, 100);
});
