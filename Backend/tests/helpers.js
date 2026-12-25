import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import bcrypt from "bcryptjs";
import { createApp } from "../app.js";
import { PLANS } from "../config/plan.js";

let mongo = null;

export const DEFAULT_HTML =
  '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Test site</title></head><body><h1>Test Site</h1><p>This is a generated test page with enough content to be valid.</p></body></html>';

export function htmlGenerator(html = DEFAULT_HTML) {
  return async function* fakeStream() {
    yield html.slice(0, 20);
    yield html.slice(20);
  };
}

export function createTestApp({ streamCompletion = htmlGenerator(), payments } = {}) {
  return createApp({
    ai: { available: true, streamCompletion },
    ...(payments ? { payments } : {}),
  });
}

export function setupTestEnv() {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = "test-jwt-secret-do-not-use-in-production";
  process.env.CLIENT_URL = "http://localhost:5173";
  process.env.FIREBASE_PROJECT_ID = "test-project";
  process.env.RAZORPAY_KEY_ID = "rzp_test_key_id";
  process.env.RAZORPAY_KEY_SECRET = "rzp_test_key_secret";
  process.env.RAZORPAY_WEBHOOK_SECRET = "rzp_test_webhook_secret";
  process.env.COOKIE_SAMESITE = "lax";
  process.env.COOKIE_SECURE = "false";
}

export async function startTestDb() {
  setupTestEnv();
  if (mongoose.connection.readyState === 0) {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
  }
}

export async function stopTestDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongo) {
    await mongo.stop();
    mongo = null;
  }
}

export async function clearDb() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export async function createUser({
  email = "user@example.com",
  password = "TestPass@123",
  name = "Test User",
  plan = "free",
  credit,
  isTestAccount = false,
} = {}) {
  const { default: UserDatabase } = await import("../model/user.js");
  const passwordHash = await bcrypt.hash(password, 4);
  return UserDatabase.create({
    name,
    email,
    passwordHash,
    plan,
    credit: credit ?? PLANS[plan].credits,
    isTestAccount,
  });
}

export async function loginAgent(app, email, password) {
  const agent = request.agent(app);
  const res = await agent.post("/auth/login").send({ email, password });
  if (res.status !== 200) {
    throw new Error(`Test login failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return agent;
}

export function postSSE(agent, urlPath, body) {
  return agent
    .post(urlPath)
    .send(body)
    .buffer(true)
    .parse((res, callback) => {
      let text = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        text += chunk;
      });
      res.on("end", () => callback(null, { text }));
    });
}

export function parseSSE(payload) {
  const text = typeof payload === "string" ? payload : payload?.text || "";
  const events = [];
  for (const block of text.split(/\n\n/)) {
    if (!block.trim()) continue;
    let event = "message";
    const dataLines = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (!dataLines.length) continue;
    const raw = dataLines.join("\n");
    let data = raw;
    try {
      data = JSON.parse(raw);
    } catch {
      // keep raw text
    }
    events.push({ event, data });
  }
  return events;
}

export function sseEvent(res, name) {
  return parseSSE(res.body).find((entry) => entry.event === name) || null;
}

export function jsonBody(res) {
  if (res.body && typeof res.body === "object" && typeof res.body.text === "string") {
    try {
      return JSON.parse(res.body.text);
    } catch {
      return res.body;
    }
  }
  return res.body;
}
