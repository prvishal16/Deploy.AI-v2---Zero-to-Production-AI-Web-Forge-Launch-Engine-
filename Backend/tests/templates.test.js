import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import request from "supertest";
import {
  startTestDb,
  stopTestDb,
  clearDb,
  createUser,
  createTestApp,
  loginAgent,
} from "./helpers.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE_ROOT = path.join(__dirname, "..", "templates");

function readManifest() {
  return JSON.parse(fs.readFileSync(path.join(TEMPLATE_ROOT, "manifest.json"), "utf8"));
}

const manifest = readManifest();
const hasPro = Array.isArray(manifest.pro) && manifest.pro.length > 0;
const freeSample = manifest.free[0];
const proSample = hasPro ? manifest.pro[0] : null;

function binaryParser(res, callback) {
  res.setEncoding("binary");
  let data = "";
  res.on("data", (chunk) => {
    data += chunk;
  });
  res.on("end", () => callback(null, Buffer.from(data, "binary")));
}

let app;

before(async () => {
  await startTestDb();
  app = createTestApp();
});

after(async () => {
  await stopTestDb();
});

test("manifest entries point at real source files", () => {
  assert.ok(manifest.free.length >= 1, "expected at least one free sample");
  for (const entry of [...manifest.free, ...(manifest.pro || [])]) {
    const dir = path.join(TEMPLATE_ROOT, entry.dir);
    assert.ok(fs.existsSync(dir), `${entry.id}: dir missing`);
    if (entry.html) {
      assert.ok(fs.existsSync(path.join(TEMPLATE_ROOT, entry.html)), `${entry.id}: html file missing`);
    }
    assert.ok(Array.isArray(entry.files) && entry.files.includes(entry.entry), `${entry.id}: entry not in files`);
    for (const file of entry.files) {
      assert.ok(fs.existsSync(path.join(dir, file)), `${entry.id}: missing file ${file}`);
    }
    if (entry.screenshot) assert.ok(fs.existsSync(path.join(dir, entry.screenshot)), `${entry.id}: missing screenshot`);
    if (entry.runLog) assert.ok(fs.existsSync(path.join(dir, entry.runLog)), `${entry.id}: missing run log`);
  }
});

test("guests get the free samples and locked pro samples", async () => {
  await clearDb();
  const res = await request(app).get("/templates");
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.canAccessPro, false);
  assert.equal(res.body.counts.free, manifest.free.length);
  assert.equal(res.body.counts.pro, (manifest.pro || []).length);
  const free = res.body.templates.find((entry) => entry.id === freeSample.id);
  assert.equal(free.available, true);
  assert.equal(free.locked, false);
  for (const entry of res.body.templates.filter((t) => t.tier === "pro")) {
    assert.equal(entry.locked, true);
    assert.equal(entry.fileCount, null);
  }
});

test("free samples open without sign-in and include source", async () => {
  await clearDb();
  const res = await request(app).get(`/templates/${freeSample.id}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.template.id, freeSample.id);
  assert.ok(res.body.template.files.length >= 1);
  const main = res.body.template.files.find((file) => file.path === freeSample.entry);
  assert.match(main.content, /<!DOCTYPE html>/i);
  assert.equal(main.language, "html");
});

test("unknown samples return 404", async () => {
  await clearDb();
  await createUser({ email: "free@example.com", password: "DemoFree@123", plan: "free" });
  const agent = await loginAgent(app, "free@example.com", "DemoFree@123");
  const detail = await request(app).get("/templates/does-not-exist");
  assert.equal(detail.status, 404);
  const download = await agent.get("/templates/does-not-exist/download");
  assert.equal(download.status, 404);
});

test("free sample ZIP download requires sign-in and returns a zip", async () => {
  await clearDb();
  await createUser({ email: "free@example.com", password: "DemoFree@123", plan: "free" });

  const guest = await request(app).get(`/templates/${freeSample.id}/download`);
  assert.equal(guest.status, 401);

  const agent = await loginAgent(app, "free@example.com", "DemoFree@123");
  const res = await agent
    .get(`/templates/${freeSample.id}/download`)
    .buffer(true)
    .parse(binaryParser);
  assert.equal(res.status, 200);
  assert.match(res.headers["content-type"], /application\/zip/);
  assert.match(res.headers["content-disposition"], new RegExp(`${freeSample.id}\\.zip`));
  assert.equal(res.body.subarray(0, 2).toString("binary"), "PK");
});

test("pro samples are blocked for free users and open for pro users", { skip: !hasPro }, async () => {
  await clearDb();
  await createUser({ email: "free@example.com", password: "DemoFree@123", plan: "free" });
  await createUser({ email: "pro@example.com", password: "DemoPro@123", plan: "pro" });

  const freeAgent = await loginAgent(app, "free@example.com", "DemoFree@123");
  const freeList = await freeAgent.get("/templates");
  assert.equal(freeList.body.canAccessPro, false);
  const lockedSummary = freeList.body.templates.find((entry) => entry.id === proSample.id);
  assert.equal(lockedSummary.locked, true);

  const freeDetail = await freeAgent.get(`/templates/${proSample.id}`);
  assert.equal(freeDetail.status, 403);
  assert.equal(freeDetail.body.code, "PRO_REQUIRED");
  const freeDownload = await freeAgent.get(`/templates/${proSample.id}/download`);
  assert.equal(freeDownload.status, 403);

  const proAgent = await loginAgent(app, "pro@example.com", "DemoPro@123");
  const proList = await proAgent.get("/templates");
  assert.equal(proList.body.canAccessPro, true);
  const unlocked = proList.body.templates.find((entry) => entry.id === proSample.id);
  assert.equal(unlocked.locked, false);

  const proDetail = await proAgent.get(`/templates/${proSample.id}`);
  assert.equal(proDetail.status, 200);
  const files = proDetail.body.template.files;
  assert.ok(files.some((file) => /^readme\.md$/i.test(file.path)));
  assert.ok(files.some((file) => file.path === proSample.entry));
  assert.ok(files.every((file) => typeof file.content === "string" && file.content.length > 0));

  const proDownload = await proAgent
    .get(`/templates/${proSample.id}/download`)
    .buffer(true)
    .parse(binaryParser);
  assert.equal(proDownload.status, 200);
  assert.equal(proDownload.body.subarray(0, 2).toString("binary"), "PK");
});

test("artifacts are only served when listed in the manifest", async () => {
  await clearDb();
  const shot = await request(app).get(`/templates/${freeSample.id}/artifact/screenshot`);
  assert.equal(shot.status, 200);
  assert.match(shot.headers["content-type"], /image\/png/);
  const noRunLog = await request(app).get(`/templates/${freeSample.id}/artifact/run-log`);
  assert.equal(noRunLog.status, 404);
  const badKind = await request(app).get(`/templates/${freeSample.id}/artifact/secret`);
  assert.equal(badKind.status, 404);
});
