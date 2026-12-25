import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { startTestDb, stopTestDb, clearDb } from "./helpers.js";
import { migrateLegacyData } from "../services/migrate.js";
import UserDatabase from "../model/user.js";

before(async () => {
  await startTestDb();
});

after(async () => {
  await stopTestDb();
});

beforeEach(async () => {
  await clearDb();
});

test("legacy `plane` values are migrated to `plan` without touching credits or other fields", async () => {
  const collection = mongoose.connection.collection("userdatas");
  const now = new Date();
  await collection.insertMany([
    { name: "P", email: "price@example.com", credit: 40, plane: "price", createdAt: now, updatedAt: now },
    { name: "E", email: "ent1@example.com", credit: 900, plane: "enterpricess", createdAt: now, updatedAt: now },
    { name: "E2", email: "ent2@example.com", credit: 12, plane: "enterprises", createdAt: now, updatedAt: now },
    { name: "F", email: "free@example.com", credit: 7, plane: "free", createdAt: now, updatedAt: now },
    { name: "N", email: "new@example.com", credit: 100, plan: "pro", createdAt: now, updatedAt: now },
  ]);

  const first = await migrateLegacyData();
  assert.equal(first.users.migrated, 4);

  const expected = {
    "price@example.com": ["pro", 40],
    "ent1@example.com": ["enterprise", 900],
    "ent2@example.com": ["enterprise", 12],
    "free@example.com": ["free", 7],
    "new@example.com": ["pro", 100],
  };

  for (const [email, [plan, credit]] of Object.entries(expected)) {
    const raw = await collection.findOne({ email });
    assert.equal(raw.plan, plan, `${email} plan`);
    assert.equal(raw.plane, undefined, `${email} legacy field removed`);
    assert.equal(raw.credit, credit, `${email} credit preserved`);

    const viaModel = await UserDatabase.findOne({ email });
    assert.equal(viaModel.plan, plan);
    assert.equal(viaModel.credit, credit);
  }

  const second = await migrateLegacyData();
  assert.equal(second.users.migrated, 0);
});

test("new users get the free plan's starting credits and plan from the plan config", async () => {
  const user = await UserDatabase.create({ name: "New", email: "brand-new@example.com" });
  assert.equal(user.credit, 100);
  assert.equal(user.plan, "free");
});
