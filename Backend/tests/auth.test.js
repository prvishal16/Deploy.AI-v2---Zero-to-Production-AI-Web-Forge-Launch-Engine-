import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestDb, stopTestDb, clearDb, createUser, createTestApp, loginAgent } from "./helpers.js";

let app;

before(async () => {
  await startTestDb();
  app = createTestApp();
});

after(async () => {
  await stopTestDb();
});

beforeEach(async () => {
  await clearDb();
});

test("email/password login sets an httpOnly cookie and returns the safe user", async () => {
  await createUser({ email: "ada@example.com", password: "Secret@123", name: "Ada" });

  const res = await request(app).post("/auth/login").send({ email: "ada@example.com", password: "Secret@123" });

  assert.equal(res.status, 200);
  assert.equal(res.body.user.email, "ada@example.com");
  assert.equal(res.body.user.name, "Ada");
  assert.equal(res.body.user.credit, 100);
  assert.equal(res.body.user.plan, "free");
  assert.equal(res.body.user.passwordHash, undefined);

  const cookie = res.headers["set-cookie"][0];
  assert.match(cookie, /token=/);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
});

test("session survives a refresh: /auth/me and /user/currentData work with only the cookie", async () => {
  await createUser({ email: "grace@example.com", password: "Secret@123", name: "Grace" });
  const agent = await loginAgent(app, "grace@example.com", "Secret@123");

  const me = await agent.get("/auth/me");
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, "grace@example.com");
  assert.equal(me.body.user.passwordHash, undefined);

  const legacy = await agent.get("/user/currentData");
  assert.equal(legacy.status, 200);
  assert.equal(legacy.body.sabdata.email, "grace@example.com");
  assert.equal(legacy.body.user.email, "grace@example.com");
});

test("wrong password and unknown email return the same 401 message", async () => {
  await createUser({ email: "linus@example.com", password: "Secret@123" });

  const wrong = await request(app).post("/auth/login").send({ email: "linus@example.com", password: "nope" });
  const unknown = await request(app).post("/auth/login").send({ email: "ghost@example.com", password: "Secret@123" });

  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(wrong.body.message, unknown.body.message);
});

test("the old raw-profile login bypass is rejected", async () => {
  const res = await request(app).post("/auth/login").send({
    name: "Attacker",
    email: "victim@example.com",
    avatar: "https://example.com/a.png",
  });
  assert.equal(res.status, 400);
  assert.equal(res.headers["set-cookie"], undefined);
});

test("signed-out requests are rejected on /auth/me and /website/getall", async () => {
  const me = await request(app).get("/auth/me");
  assert.equal(me.status, 401);
  const sites = await request(app).get("/website/getall");
  assert.equal(sites.status, 401);
});

test("logout clears the session cookie", async () => {
  await createUser({ email: "kelvin@example.com", password: "Secret@123" });
  const agent = await loginAgent(app, "kelvin@example.com", "Secret@123");

  const logout = await agent.post("/auth/logout");
  assert.equal(logout.status, 200);
  const cookie = logout.headers["set-cookie"][0];
  assert.match(cookie, /token=;/);

  const me = await agent.get("/auth/me");
  assert.equal(me.status, 401);
});

test("register creates a free account with 100 credits and signs it in", async () => {
  const agent = request.agent(app);
  const res = await agent
    .post("/auth/register")
    .send({ name: "New Builder", email: "New.Builder@Example.com", password: "StrongPass@123" });

  assert.equal(res.status, 201);
  assert.equal(res.body.user.name, "New Builder");
  assert.equal(res.body.user.email, "new.builder@example.com");
  assert.equal(res.body.user.plan, "free");
  assert.equal(res.body.user.credit, 100);
  assert.equal(res.body.user.isTestAccount, false);
  assert.equal(res.body.user.passwordHash, undefined);

  const me = await agent.get("/auth/me");
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, "new.builder@example.com");

  const again = await request(app).post("/auth/login").send({ email: "new.builder@example.com", password: "StrongPass@123" });
  assert.equal(again.status, 200);
});

test("register rejects duplicate emails and weak input", async () => {
  await createUser({ email: "taken@example.com", password: "Secret@123" });

  const duplicate = await request(app)
    .post("/auth/register")
    .send({ name: "Copycat", email: "TAKEN@example.com", password: "StrongPass@123" });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.code, "EMAIL_TAKEN");
  assert.equal(duplicate.headers["set-cookie"], undefined);

  const badEmail = await request(app).post("/auth/register").send({ name: "X", email: "not-an-email", password: "StrongPass@123" });
  assert.equal(badEmail.status, 400);

  const shortPassword = await request(app).post("/auth/register").send({ name: "X", email: "x@example.com", password: "short" });
  assert.equal(shortPassword.status, 400);
  assert.match(shortPassword.body.message, /at least 8/i);

  const missing = await request(app).post("/auth/register").send({ name: "X" });
  assert.equal(missing.status, 400);

  const notCreated = await request(app).post("/auth/register").send({ name: "X", email: "not-an-email", password: "StrongPass@123" });
  assert.equal(notCreated.headers["set-cookie"], undefined);
});

test("Google login rejects a bogus ID token", async () => {
  const res = await request(app).post("/auth/google").send({ idToken: "not-a-real-token" });
  assert.equal(res.status, 401);
  assert.equal(res.body.success, false);
  assert.equal(res.headers["set-cookie"], undefined);
});
