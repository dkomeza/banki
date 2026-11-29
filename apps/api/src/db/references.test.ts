import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type SQL, sql } from "drizzle-orm";
import { insertOtherUser } from "../testing/other-user";
import { type OpenedDatabase, openDatabase } from "./database";
import { applyMigrations } from "./migrate";

// Every reference between two of a User's records stays within that User's
// records (ADR-0036): the database refuses one that points at another User's.

let tempDir: string;
let opened: OpenedDatabase;

const MINE = "me";
const THEIRS = "them";

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), "banki-references-"));
  opened = openDatabase(tempDir);
  applyMigrations(opened.db);
  for (const userId of [MINE, THEIRS]) {
    insertOtherUser(opened.db, userId);
    // Each User has a Folder and a Deck, named after them.
    opened.db.run(
      sql`INSERT INTO folder (id, user_id, name, name_key, created_at, updated_at) VALUES (${`folder-${userId}`}, ${userId}, 'F', 'f', 0, 0)`,
    );
    opened.db.run(
      sql`INSERT INTO deck (id, user_id, name, name_key, created_at, updated_at) VALUES (${`deck-${userId}`}, ${userId}, 'D', 'd', 0, 0)`,
    );
  }
});

afterEach(() => {
  opened.close();
  rmSync(tempDir, { recursive: true, force: true });
});

/** Each of the six references, as an insert of my row pointing at `owner`'s record. */
const INSERTS: Record<string, (owner: string) => SQL> = {
  "a Card's Deck": (owner) =>
    sql`INSERT INTO card (id, user_id, deck_id, front, back, created_at, updated_at) VALUES ('c', ${MINE}, ${`deck-${owner}`}, 'f', 'b', 0, 0)`,
  "a Deck's Folder": (owner) =>
    sql`INSERT INTO deck (id, user_id, folder_id, name, name_key, created_at, updated_at) VALUES ('d2', ${MINE}, ${`folder-${owner}`}, 'D2', 'd2', 0, 0)`,
  "a Folder's parent": (owner) =>
    sql`INSERT INTO folder (id, user_id, parent_id, name, name_key, created_at, updated_at) VALUES ('f2', ${MINE}, ${`folder-${owner}`}, 'F2', 'f2', 0, 0)`,
  "an Import's Deck": (owner) =>
    sql`INSERT INTO import (id, user_id, deck_id, file_name, source, created_at) VALUES ('i', ${MINE}, ${`deck-${owner}`}, 'f.json', 'json', 0)`,
  "a Plan's Deck": (owner) =>
    sql`INSERT INTO plan (id, user_id, deck_id, deadline, daily_minutes, created_at, updated_at) VALUES ('p', ${MINE}, ${`deck-${owner}`}, '2026-12-12', 30, 0, 0)`,
  "a Tuning log row's Deck": (owner) =>
    sql`INSERT INTO parameter_tuning (id, user_id, ran_at, trigger, review_count, outcome, deck_id) VALUES ('t', ${MINE}, 0, 'manual', 0, 'kept', ${`deck-${owner}`})`,
};

/** What `run` fails with, as SQLite words it, or undefined when it doesn't fail. */
const failureOf = (run: () => unknown): string | undefined => {
  try {
    run();
    return undefined;
  } catch (error) {
    // Drizzle wraps SQLite's error in one of its own.
    const cause = error instanceof Error ? error.cause : undefined;
    return cause instanceof Error ? cause.message : String(error);
  }
};

describe.each(Object.entries(INSERTS))("%s", (_, insert) => {
  test("refuses another User's record, on the foreign key", () => {
    expect(failureOf(() => opened.db.run(insert(THEIRS)))).toBe("FOREIGN KEY constraint failed");
  });

  test("takes the User's own", () => {
    expect(failureOf(() => opened.db.run(insert(MINE)))).toBeUndefined();
  });
});

test("moving a Card or a Deck to another User's Deck or Folder is refused the same way", () => {
  opened.db.run(
    sql`INSERT INTO card (id, user_id, deck_id, front, back, created_at, updated_at) VALUES ('c', ${MINE}, ${`deck-${MINE}`}, 'f', 'b', 0, 0)`,
  );

  expect(failureOf(() => opened.db.run(sql`UPDATE card SET deck_id = ${`deck-${THEIRS}`}`))).toBe(
    "FOREIGN KEY constraint failed",
  );
  expect(
    failureOf(() =>
      opened.db.run(sql`UPDATE deck SET folder_id = ${`folder-${THEIRS}`} WHERE user_id = ${MINE}`),
    ),
  ).toBe("FOREIGN KEY constraint failed");
});

/** A table's foreign keys, each as `columns → table(columns) on delete`, as SQLite has them. */
const foreignKeysOf = (table: string) => {
  const rows = opened.db.all<{
    id: number;
    table: string;
    from: string;
    to: string;
    on_delete: string;
  }>(sql.raw(`PRAGMA foreign_key_list(${table})`));
  const keys = new Map<number, typeof rows>();
  for (const row of rows) keys.set(row.id, [...(keys.get(row.id) ?? []), row]);
  return [...keys.values()]
    .map((columns) => {
      const from = columns.map((c) => c.from).join(", ");
      const to = columns.map((c) => c.to).join(", ");
      return `(${from}) → ${columns[0]?.table}(${to}) ${columns[0]?.on_delete}`;
    })
    .toSorted();
};

test("each of the six is composite on user_id and cascades, and a Card's Import is the one exception", () => {
  const toUser = "(user_id) → user(id) CASCADE";
  expect(foreignKeysOf("card")).toEqual(
    [
      "(deck_id, user_id) → deck(id, user_id) CASCADE",
      "(import_id) → import(id) SET NULL",
      toUser,
    ].toSorted(),
  );
  expect(foreignKeysOf("deck")).toEqual(
    ["(folder_id, user_id) → folder(id, user_id) CASCADE", toUser].toSorted(),
  );
  expect(foreignKeysOf("folder")).toEqual(
    ["(parent_id, user_id) → folder(id, user_id) CASCADE", toUser].toSorted(),
  );
  for (const table of ["import", "plan", "parameter_tuning"]) {
    expect(foreignKeysOf(table)).toEqual(
      ["(deck_id, user_id) → deck(id, user_id) CASCADE", toUser].toSorted(),
    );
  }
  // What each composite key refers to is unique.
  expect(
    opened.db.values(
      sql`SELECT name, sql FROM sqlite_master WHERE name IN ('deck_id_user_id', 'folder_id_user_id') ORDER BY name`,
    ),
  ).toEqual([
    ["deck_id_user_id", "CREATE UNIQUE INDEX `deck_id_user_id` ON `deck` (`id`,`user_id`)"],
    ["folder_id_user_id", "CREATE UNIQUE INDEX `folder_id_user_id` ON `folder` (`id`,`user_id`)"],
  ]);
});

test("a Card's Import is still one column, and the Import's removal leaves the Card, from no Import", () => {
  opened.db.run(
    sql`INSERT INTO import (id, user_id, deck_id, file_name, source, created_at) VALUES ('i', ${MINE}, ${`deck-${MINE}`}, 'f.json', 'json', 0)`,
  );
  opened.db.run(
    sql`INSERT INTO card (id, user_id, deck_id, front, back, created_at, updated_at, import_id) VALUES ('c', ${MINE}, ${`deck-${MINE}`}, 'f', 'b', 0, 0, 'i')`,
  );

  opened.db.run(sql`DELETE FROM import`);

  expect(opened.db.values(sql`SELECT id, user_id, import_id FROM card`)).toEqual([
    ["c", MINE, null],
  ]);
});

test("a Deck's removal still takes its Cards, Imports, Plan and Tuning log rows, and a Folder's its Decks and Folders", () => {
  opened.db.run(
    sql`INSERT INTO folder (id, user_id, parent_id, name, name_key, created_at, updated_at) VALUES ('inner', ${MINE}, ${`folder-${MINE}`}, 'I', 'i', 0, 0)`,
  );
  opened.db.run(
    sql`INSERT INTO deck (id, user_id, folder_id, name, name_key, created_at, updated_at) VALUES ('inside', ${MINE}, 'inner', 'D', 'd', 0, 0)`,
  );
  for (const insert of Object.values(INSERTS)) opened.db.run(insert(MINE));

  opened.db.run(sql`DELETE FROM deck WHERE id = ${`deck-${MINE}`}`);
  opened.db.run(sql`DELETE FROM folder WHERE id = ${`folder-${MINE}`}`);

  for (const table of ["card", "import", "plan", "parameter_tuning"]) {
    expect(opened.db.values(sql.raw(`SELECT id FROM ${table}`))).toEqual([]);
  }
  expect(opened.db.values(sql`SELECT id FROM folder ORDER BY id`)).toEqual([[`folder-${THEIRS}`]]);
  expect(opened.db.values(sql`SELECT id FROM deck ORDER BY id`)).toEqual([[`deck-${THEIRS}`]]);
});
