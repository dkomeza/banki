import { defineCommand } from "citty";
import { openDatabase } from "../db/database";
import { applyMigrations } from "../db/migrate";
import { CliExit, readConfig, runCommand } from "./common";

export const migrate = defineCommand({
  meta: {
    name: "migrate",
    description: "Apply every pending migration to the database, as the API does on start",
  },
  run: () => runCommand(applyPendingMigrations),
});

async function applyPendingMigrations() {
  const config = readConfig();
  let applied: string[];
  try {
    // Creates the data directory and the database when they don't exist yet.
    const database = openDatabase(config.dataDir);
    try {
      applied = applyMigrations(database.db);
    } finally {
      database.close();
    }
  } catch (error) {
    // applyMigrations applies all or nothing, so the database is as it was.
    const message = error instanceof Error ? error.message : String(error);
    throw new CliExit(`The migrations failed: ${message}`);
  }
  console.log(applied.length === 0 ? "The database is up to date." : applied.join("\n"));
}
