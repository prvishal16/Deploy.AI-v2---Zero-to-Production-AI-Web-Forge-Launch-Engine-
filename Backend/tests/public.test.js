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
  DEFAULT_HTML,
} from "./helpers.js";

let app;
let ownerAgent;
let siteId;

const SECRET_HTML =
  '<!DOCTYPE html><html><body><h1>Public page</h1><p>This HTML is meant to be seen by visitors.</p></body></html>';

before(async () => {
  await startTestDb();
  app = createTestApp();
});

after(async () => {
  await stopTestDb();
});

beforeEach(async () => {
  await clearDb();
  const { default: Website } = await import("../model/website.js");
  const owner = await createUser({ email: "publisher@example.com", password: "PublishPass@123", name: "Publisher" });
  ownerAgent = await loginAgent(app, "publisher@example.com", "PublishPass@123");
  const site = await Website.create({
    user: owner._id,
    title: "Published title",
    latestcode: SECRET_HTML,
    slug: "publicslug1",
    deployed: false,
    converasation: [
      { role: "user", content: "PRIVATE_CONVERSATION_MARKER prompt" },
      { role: "ai", content: "PRIVATE_CONVERSATION_MARKER reply" },
    ],
    versions: [{ code: DEFAULT_HTML, note: "Initial generation" }],
  });
  siteId = String(site._id);
});

test("an unpublished site is not served publicly", async () => {
  const res = await request(app).get("/website/public/publicslug1");
  assert.equal(res.status, 404);

  const legacy = await request(app).get("/website/getbyslug/publicslug1");
  assert.equal(legacy.status, 404);
});

test("anyone can open a published site without signing in, and gets title + HTML only", async () => {
  const publish = await ownerAgent.post(`/website/${siteId}/deploy`);
  assert.equal(publish.status, 200);

  const res = await request(app).get("/website/public/publicslug1");
  assert.equal(res.status, 200);
  assert.deepEqual(Object.keys(res.body).sort(), ["code", "title"]);
  assert.equal(res.body.title, "Published title");
  assert.equal(res.body.code, SECRET_HTML);
  assert.equal(res.body.conversation, undefined);
  assert.equal(res.body.user, undefined);
  assert.equal(res.body._id, undefined);
  assert.ok(!JSON.stringify(res.body).includes("PRIVATE_CONVERSATION_MARKER"));

  const unauthenticatedLegacy = await request(app).get("/website/getbyslug/publicslug1");
  assert.equal(unauthenticatedLegacy.status, 200);
  assert.deepEqual(Object.keys(unauthenticatedLegacy.body).sort(), ["code", "title"]);

  const wrongSlug = await request(app).get("/website/public/doesnotexist");
  assert.equal(wrongSlug.status, 404);
});

test("unpublishing turns the public link off immediately", async () => {
  await ownerAgent.post(`/website/${siteId}/deploy`);
  assert.equal((await request(app).get("/website/public/publicslug1")).status, 200);

  const unpublish = await ownerAgent.post(`/website/${siteId}/unpublish`);
  assert.equal(unpublish.status, 200);

  assert.equal((await request(app).get("/website/public/publicslug1")).status, 404);
  assert.equal((await request(app).get("/website/getbyslug/publicslug1")).status, 404);
});

test("public responses are not cacheable so unpublishing is respected", async () => {
  await ownerAgent.post(`/website/${siteId}/deploy`);
  const res = await request(app).get("/website/public/publicslug1");
  assert.match(res.headers["cache-control"], /no-store/);
});

test("deleting a published site turns its link off", async () => {
  await ownerAgent.post(`/website/${siteId}/deploy`);
  const removed = await ownerAgent.delete(`/website/${siteId}`);
  assert.equal(removed.status, 200);
  assert.equal((await request(app).get("/website/public/publicslug1")).status, 404);
});
