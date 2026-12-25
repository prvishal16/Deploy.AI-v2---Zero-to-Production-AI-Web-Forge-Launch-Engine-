import dotenv from "dotenv";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

dotenv.config({ path: path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".env") });

const { default: bcrypt } = await import("bcryptjs");
const { default: connectDb } = await import("../config/db.js");
const { default: UserDatabase } = await import("../model/user.js");
const { default: Website } = await import("../model/website.js");
const { PLANS } = await import("../config/plan.js");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE_ROOT = path.join(__dirname, "..", "templates");

const TEST_ACCOUNTS = [
  {
    plan: "free",
    email: (process.env.TEST_FREE_EMAIL || "free@deploy.ai").toLowerCase(),
    password: process.env.TEST_FREE_PASSWORD || "DemoFree@123",
    name: "Free Demo",
  },
  {
    plan: "pro",
    email: (process.env.TEST_PRO_EMAIL || "pro@deploy.ai").toLowerCase(),
    password: process.env.TEST_PRO_PASSWORD || "DemoPro@123",
    name: "Pro Demo",
  },
];

function loadFreeSamples() {
  const manifestPath = path.join(TEMPLATE_ROOT, "manifest.json");
  if (!fs.existsSync(manifestPath)) return [];
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const free = Array.isArray(manifest?.free) ? manifest.free : [];
    return free
      .filter((entry) => entry?.id && entry?.html)
      .map((entry) => {
        const filePath = path.join(TEMPLATE_ROOT, entry.html);
        if (!fs.existsSync(filePath)) return null;
        return {
          id: entry.id,
          title: `${entry.title} (sample)`.slice(0, 80),
          html: fs.readFileSync(filePath, "utf8"),
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function seedSeededProjects(user, samples, planId) {
  let created = 0;
  for (const sample of samples.slice(0, 2)) {
    const existing = await Website.findOne({ user: user._id, seeded: true, title: sample.title });
    if (existing) continue;
    await Website.create({
      user: user._id,
      title: sample.title,
      latestcode: sample.html,
      slug: `seed-${planId}-${sample.id}`.slice(0, 60),
      seeded: true,
      deployed: false,
      converasation: [],
      versions: [{ code: sample.html, note: "Seeded sample", createdAt: new Date() }],
    });
    created += 1;
  }
  return created;
}

async function main() {
  await connectDb();
  const samples = loadFreeSamples();

  for (const account of TEST_ACCOUNTS) {
    const plan = PLANS[account.plan];
    const passwordHash = await bcrypt.hash(account.password, 10);
    const user = await UserDatabase.findOneAndUpdate(
      { email: account.email },
      {
        $set: {
          name: account.name,
          email: account.email,
          plan: account.plan,
          credit: plan.credits,
          isTestAccount: true,
          passwordHash,
          avatar: "",
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );

    const createdSites = await seedSeededProjects(user, samples, account.plan);
    console.log(
      `Seeded ${account.email} (${account.plan}, ${plan.credits} credits) with ${createdSites} read-only sample project(s).`,
    );
  }

  if (samples.length === 0) {
    console.log("No templates/manifest.json free samples found yet; skipped seeding read-only projects.");
  }
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error("Seed failed:", error?.message || error);
  process.exitCode = 1;
  try {
    await mongoose.disconnect();
  } catch {
    // ignore
  }
});
