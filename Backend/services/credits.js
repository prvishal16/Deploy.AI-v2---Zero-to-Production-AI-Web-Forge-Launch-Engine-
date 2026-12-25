import UserDatabase from "../model/user.js";
import AiUsage from "../model/aiUsage.js";
import { TEST_ACCOUNT_LIMITS } from "../config/plan.js";
import { HttpError } from "../utils/httpError.js";

export function utcDay(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

async function incrementUsage(key, day) {
  try {
    const doc = await AiUsage.findOneAndUpdate(
      { key, day },
      { $inc: { count: 1 } },
      { upsert: true, returnDocument: "after" },
    );
    return doc.count;
  } catch (error) {
    if (error?.code === 11000) {
      const doc = await AiUsage.findOneAndUpdate(
        { key, day },
        { $inc: { count: 1 } },
        { returnDocument: "after" },
      );
      return doc.count;
    }
    throw error;
  }
}

export async function enforceTestDailyLimit(user, ip) {
  if (!user?.isTestAccount) return;

  const day = utcDay();
  const accountKey = `user:${user._id}`;
  const ipKey = `ip:${ip || "unknown"}`;

  const accountCount = await incrementUsage(accountKey, day);
  if (accountCount > TEST_ACCOUNT_LIMITS.perAccountPerDay) {
    throw new HttpError(
      429,
      `This test account has reached its daily AI limit (${TEST_ACCOUNT_LIMITS.perAccountPerDay} requests). Try again tomorrow.`,
      "TEST_DAILY_LIMIT",
    );
  }

  const ipCount = await incrementUsage(ipKey, day);
  if (ipCount > TEST_ACCOUNT_LIMITS.perIpPerDay) {
    await AiUsage.updateOne({ key: accountKey, day }, { $inc: { count: -1 } });
    throw new HttpError(
      429,
      `The daily AI limit for this network has been reached (${TEST_ACCOUNT_LIMITS.perIpPerDay} requests). Try again tomorrow.`,
      "TEST_IP_DAILY_LIMIT",
    );
  }
}

export async function chargeCredits(userId, cost) {
  const updated = await UserDatabase.findOneAndUpdate(
    { _id: userId, credit: { $gte: cost } },
    { $inc: { credit: -cost } },
    { returnDocument: "after" },
  );
  return updated;
}

export async function refundCredits(userId, cost) {
  await UserDatabase.updateOne({ _id: userId }, { $inc: { credit: cost } });
}

export async function getCreditBalance(userId) {
  const user = await UserDatabase.findById(userId).select("credit");
  return user?.credit ?? 0;
}
