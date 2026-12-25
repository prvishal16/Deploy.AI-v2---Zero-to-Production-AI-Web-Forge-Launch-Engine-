import mongoose from "mongoose";

const LEGACY_PLAN_MAP = {
  free: "free",
  pro: "pro",
  price: "pro",
  enterprise: "enterprise",
  enterprises: "enterprise",
  enterpricess: "enterprise",
};

/**
 * Safely moves legacy `plane` values (free / price / enterpricess) onto `plan`
 * (free / pro / enterprise) without touching credits or any other field.
 * Idempotent: only touches documents that still carry a `plane` field.
 */
export async function migrateLegacyUserPlans() {
  const collection = mongoose.connection.collection("userdatas");
  const cursor = collection.find({ plane: { $exists: true } });
  let migrated = 0;

  for await (const doc of cursor) {
    const mapped = LEGACY_PLAN_MAP[doc.plane] || "free";
    await collection.updateOne(
      { _id: doc._id },
      { $set: { plan: mapped }, $unset: { plane: "" } },
    );
    migrated += 1;
  }

  return { migrated };
}

export async function migrateLegacyData() {
  const users = await migrateLegacyUserPlans();
  return { users };
}
