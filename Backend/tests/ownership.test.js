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
  postSSE,
  sseEvent,
  jsonBody,
  DEFAULT_HTML,
} from "./helpers.js";

let app;
let owner;
let other;
let ownerAgent;
let otherAgent;
let site;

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
  owner = await createUser({ email: "owner@example.com", password: "OwnerPass@123", name: "Owner", credit: 500 });
  other = await createUser({ email: "other@example.com", password: "OtherPass@123", name: "Other", credit: 500 });
  ownerAgent = await loginAgent(app, "owner@example.com", "OwnerPass@123");
  otherAgent = await loginAgent(app, "other@example.com", "OtherPass@123");
  site = await Website.create({
    user: owner._id,
    title: "Owner site",
    latestcode: DEFAULT_HTML,
    slug: "ownersite01",
    versions: [{ code: DEFAULT_HTML, note: "Initial generation" }],
  });
});

test("another user cannot read, edit, update, duplicate, delete, publish or unpublish a site", async () => {
  const id = String(site._id);

  assert.equal((await otherAgent.get(`/website/getwebsite/${id}`)).status, 404);
  assert.equal((await otherAgent.put(`/website/${id}`).send({ title: "Hijacked" })).status, 404);
  assert.equal((await otherAgent.delete(`/website/${id}`)).status, 404);
  assert.equal((await otherAgent.post(`/website/${id}/duplicate`)).status, 404);
  assert.equal((await otherAgent.post(`/website/${id}/deploy`)).status, 404);
  assert.equal((await otherAgent.post(`/website/${id}/unpublish`)).status, 404);
  assert.equal((await otherAgent.get(`/website/${id}/versions`)).status, 404);

  const update = await postSSE(otherAgent, `/website/update/${id}`, { prompt: "Delete everything" });
  assert.equal(update.status, 404);
  assert.equal(jsonBody(update).success, false);

  const { default: Website } = await import("../model/website.js");
  const fresh = await Website.findById(id);
  assert.equal(fresh.title, "Owner site");
  assert.equal(fresh.latestcode, DEFAULT_HTML);
  assert.equal(fresh.deployed, false);
});

test("site lists are scoped to the signed-in owner", async () => {
  const ownerList = await ownerAgent.get("/website/getall");
  assert.equal(ownerList.status, 200);
  assert.equal(ownerList.body.websites.length, 1);
  assert.equal(ownerList.body.websites[0]._id, String(site._id));

  const otherList = await otherAgent.get("/website/getall");
  assert.equal(otherList.status, 200);
  assert.equal(otherList.body.websites.length, 0);
});

test("invalid ids return 404 rather than a server error", async () => {
  assert.equal((await ownerAgent.get("/website/getwebsite/not-an-id")).status, 404);
  assert.equal((await ownerAgent.put("/website/not-an-id").send({ title: "X" })).status, 404);
  assert.equal((await ownerAgent.delete("/website/not-an-id")).status, 404);
});

test("the owner can rename, duplicate and delete", async () => {
  const id = String(site._id);

  const rename = await ownerAgent.put(`/website/${id}`).send({ title: "Renamed site" });
  assert.equal(rename.status, 200);
  assert.equal(rename.body.website.title, "Renamed site");

  const duplicate = await ownerAgent.post(`/website/${id}/duplicate`);
  assert.equal(duplicate.status, 201);
  assert.equal(duplicate.body.website.title, "Renamed site (copy)");
  assert.notEqual(duplicate.body.website._id, id);
  assert.notEqual(duplicate.body.website.slug, "ownersite01");
  assert.equal(duplicate.body.website.deployed, false);

  const removed = await ownerAgent.delete(`/website/${duplicate.body.website._id}`);
  assert.equal(removed.status, 200);
  assert.equal((await ownerAgent.get(`/website/getwebsite/${duplicate.body.website._id}`)).status, 404);
});

test("publishing sets a shareable URL from CLIENT_URL and unpublishing preserves the slug", async () => {
  const id = String(site._id);

  const published = await ownerAgent.post(`/website/${id}/deploy`);
  assert.equal(published.status, 200);
  assert.equal(published.body.deployed, true);
  assert.equal(published.body.slug, "ownersite01");
  assert.equal(published.body.url, "http://localhost:5173/site/ownersite01");

  const legacyDeploy = await ownerAgent.get(`/website/deploy/${id}`);
  assert.equal(legacyDeploy.status, 200);
  assert.equal(legacyDeploy.body.slug, "ownersite01");

  const unpublished = await ownerAgent.post(`/website/${id}/unpublish`);
  assert.equal(unpublished.status, 200);
  assert.equal(unpublished.body.deployed, false);
  assert.equal(unpublished.body.slug, "ownersite01");

  const fresh = await ownerAgent.get(`/website/getwebsite/${id}`);
  assert.equal(fresh.body.website.deployed, false);
  assert.equal(fresh.body.website.slug, "ownersite01");
});
