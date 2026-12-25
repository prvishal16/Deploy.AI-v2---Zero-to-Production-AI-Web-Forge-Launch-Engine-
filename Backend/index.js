import dotenv from "dotenv";
dotenv.config();

import connectDb from "./config/db.js";
import { createApp } from "./app.js";
import { assertConfig, configWarnings } from "./config/env.js";
import { migrateLegacyData } from "./services/migrate.js";

const port = Number(process.env.PORT) || 7000;

async function main() {
  assertConfig();
  await connectDb();
  const migration = await migrateLegacyData();
  if (migration.users.migrated > 0) {
    console.log(`Migrated ${migration.users.migrated} legacy user plan record(s).`);
  }

  const app = createApp();
  const server = app.listen(port, () => {
    console.log(`Deploy.AI API listening on http://localhost:${port}`);
    for (const warning of configWarnings()) {
      console.warn(`[config] ${warning}`);
    }
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((error) => {
  console.error("Failed to start Deploy.AI API:", error?.message || error);
  process.exit(1);
});
