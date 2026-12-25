import dotenv from "dotenv";
dotenv.config();

import connectDb from "../config/db.js";
import { migrateLegacyData } from "../services/migrate.js";
import mongoose from "mongoose";

async function main() {
  await connectDb();
  const result = await migrateLegacyData();
  console.log(`Migrated ${result.users.migrated} legacy user plan record(s).`);
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error("Migration failed:", error?.message || error);
  process.exitCode = 1;
  try {
    await mongoose.disconnect();
  } catch {
    // ignore
  }
});
