import { Database as SQLite } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { migrationsFolder } from "../db/migrate";
import { bootApps } from "../testing/app";
import { runCli } from "../testing/cli";

// These run the real CLI in a child process against a temporary data
// directory, as a deploy's beforeStart does, then check the database directly
// or through an app booted against it.

const { boot, dataDir } = bootApps();

const migrate = () => runCli(["migrate"], { dataDir: dataDir() });

/** Every committed migration's tag, in the order they apply. */
const TAGS = z
  .object({ entries: z.array(z.object({ tag: z.string() })) })
  .parse(JSON.parse(readFileSync(join(migrationsFolder, "meta", "_journal.json"), "utf8")))
  .entries.map((entry) => entry.tag);

/** The database's schema and the migrations it has recorded, to compare before and after. */
function snapshot() {
  const sqlite = new SQLite(join(dataDir(), "banki.db"), { readonly: true });
  try {
    return {
      schema: sqlite.query("SELECT type, name, sql FROM sqlite_master ORDER BY name").all(),
      migrations: sqlite.query("SELECT hash, created_at FROM __drizzle_migrations").all(),
    };
  } finally {
    sqlite.close();
  }
}

describe("banki migrate", () => {
  test("creates the database in an empty data directory and prints every migration it applied", async () => {
    expect(existsSync(dataDir())).toBe(false);

    const result = await migrate();

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe(`${TAGS.join("\n")}\n`);
    expect(existsSync(join(dataDir(), "banki.db"))).toBe(true);
  });

  test("leaves nothing for the api to apply on start", async () => {
    await migrate();

    expect(boot().appliedMigrations).toEqual([]);
  });

  test("says the database is up to date when nothing is pending", async () => {
    await migrate();

    const result = await migrate();

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe("The database is up to date.\n");
  });

  test("applies nothing and exits 1 for a migration older than the latest applied one", async () => {
    await migrate();
    // The first migration goes missing from the record, as one that arrived
    // through a merge after a newer one was applied would be.
    const sqlite = new SQLite(join(dataDir(), "banki.db"));
    sqlite.run(
      "DELETE FROM __drizzle_migrations WHERE created_at = (SELECT MIN(created_at) FROM __drizzle_migrations)",
    );
    sqlite.close();
    const before = snapshot();

    const result = await migrate();

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain(`Migrations not applied: ${TAGS[0]}.`);
    expect(snapshot()).toEqual(before);
  });

  test("exits 1 with the error when the database can't be opened", async () => {
    await migrate();
    await Bun.write(join(dataDir(), "banki.db"), "not a database");

    const result = await migrate();

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("The migrations failed:");
  });
});
