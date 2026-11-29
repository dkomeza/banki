import { Database as SQLite } from "bun:sqlite";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { randomUUID } from "node:crypto";
import {
  ApiError,
  CardResponse,
  CreateInviteResponse,
  DeckResponse,
  FolderResponse,
  type GradeResponse,
} from "@banki/shared";
import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { PUBLIC_ROUTES } from "../app";
import { importsDirOf, openDatabase, uploadsDirOf } from "../db/database";
import type { SignedInEnv } from "../http/require-signed-in";
import { OPENROUTER_KEY_URL, type OpenRouterFetch } from "../openrouter/check-api-key";
import { createCardRepository } from "../repositories/cards";
import { createDeckRepository } from "../repositories/decks";
import { createFolderRepository } from "../repositories/folders";
import { createImageRepository } from "../repositories/images";
import { createImportRepository } from "../repositories/imports";
import { resetProgress } from "../repositories/progress-resets";
import { createReviewRepository } from "../repositories/reviews";
import { ORIGIN, createTestApp, invite, setUp } from "../testing/app";
import { insertOtherUser } from "../testing/other-user";
import { makeZip } from "../testing/zip";

// Every signed-in route, called by the signed-in User with another User's
// record, answers exactly as for an unknown one, and changes nothing of theirs
// (ADR-0036). A route that names no record is listed too, so that a new route
// can't land without a row here.

/** The records a request can name, by kind: another User's, or ones no one has. */
type Ids = {
  folder: string;
  /** A Folder inside `folder`. */
  innerFolder: string;
  /** A Deck inside `innerFolder`, with `card` in it. */
  deck: string;
  card: string;
  /** A Deletion of a Card of `deck`'s. */
  deletion: string;
  /** `card`'s newest Review. */
  review: string;
  /** An unconfirmed Import into `deck`, with `stagedImage` staged. */
  unconfirmedImport: string;
  stagedImage: string;
  /** A confirmed Import into `deck`, with Cards to undo. */
  confirmedImport: string;
  /** An Image's file name, which `card` refers to. */
  image: string;
};

/** A request, by its method, path and body: JSON, or raw bytes of a type. */
type Call = {
  method: string;
  path: string;
  json?: unknown;
  raw?: { body: string | Uint8Array; type: string };
};

/** One way a route names a record, as a request for the records `ids` name. */
type Case = { names: string; call: (ids: Ids) => Call };

/** A route that names no record: there is no other User's to give it. */
const NAMES_NO_RECORD = "names no record";

/** What an Admin route can name: a User other than the Admin, and a pending Invite. */
type AdminIds = { user: string; invite: string };

/**
 * A route only the Admin reaches (ADR-0037): signed in as a User who isn't,
 * it answers exactly as an unknown path does, and changes nothing.
 */
type AdminOnly = { adminOnly: (ids: AdminIds) => Call };

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const card = (front: string, back = "b") => ({ front, back, tags: [], gradingNotes: null });
const cardFile = (cards: unknown[]) =>
  JSON.stringify({ $schema: null, format: "banki", version: 1, macros: [], cards });
const GRADE: GradeResponse = {
  rating: "hard",
  feedback: "Close.",
  missing: [],
  mistakes: [],
  model: "anthropic/claude-haiku-5.5",
};
/** A Deadline 60 days from now: after today and within 2 years, wherever the User is. */
const DEADLINE = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

let tempDir: string;
let dataDir: string;
let booted: ReturnType<typeof createTestApp>;
let cookie: string;
/** The signed-in User's own records, which some requests name beside another User's. */
let mine: { deck: string; folder: string; card: string; deletion: string };
let theirs: Ids;
let theirUserId: string;
/** A signed-in User who isn't the Admin, and what Admin routes can name. */
let member: string;
let adminIds: AdminIds;
const UNKNOWN: Ids = {
  folder: randomUUID(),
  innerFolder: randomUUID(),
  deck: randomUUID(),
  card: randomUUID(),
  deletion: randomUUID(),
  review: randomUUID(),
  unconfirmedImport: randomUUID(),
  stagedImage: "a.png",
  confirmedImport: randomUUID(),
  image: `${randomUUID()}.png`,
};

/** Every place OpenRouter was asked, other than to check the API key. */
const reached: string[] = [];
const openRouterFetch: OpenRouterFetch = async (url) => {
  if (url === OPENROUTER_KEY_URL) return new Response("{}", { status: 200 });
  reached.push(url);
  throw new TypeError("Tests never reach the real OpenRouter");
};

/**
 * Every signed-in route, as `"METHOD /path"` the way Hono lists it, and each
 * way it names a record, or `NAMES_NO_RECORD`.
 */
const ROUTES: Record<string, readonly Case[] | typeof NAMES_NO_RECORD | AdminOnly> = {
  "GET /api/admin": { adminOnly: () => ({ method: "GET", path: "/api/admin" }) },
  "POST /api/admin/invites": {
    adminOnly: () => ({ method: "POST", path: "/api/admin/invites", json: { note: "x" } }),
  },
  "DELETE /api/admin/invites/:id": {
    adminOnly: (ids) => ({ method: "DELETE", path: `/api/admin/invites/${ids.invite}` }),
  },
  "POST /api/admin/users/:id/reset-link": {
    adminOnly: (ids) => ({ method: "POST", path: `/api/admin/users/${ids.user}/reset-link` }),
  },
  "DELETE /api/admin/users/:id/reset-link": {
    adminOnly: (ids) => ({ method: "DELETE", path: `/api/admin/users/${ids.user}/reset-link` }),
  },
  "DELETE /api/admin/users/:id": {
    adminOnly: (ids) => ({ method: "DELETE", path: `/api/admin/users/${ids.user}` }),
  },
  "POST /api/auth/change-password": NAMES_NO_RECORD,
  "GET /api/me": NAMES_NO_RECORD,
  "POST /api/me/email": NAMES_NO_RECORD,
  "GET /api/settings": NAMES_NO_RECORD,
  "PATCH /api/settings": NAMES_NO_RECORD,
  "PUT /api/settings/timezone/initial": NAMES_NO_RECORD,
  "PUT /api/settings/api-key": NAMES_NO_RECORD,
  "DELETE /api/settings/api-key": NAMES_NO_RECORD,
  "GET /api/statistics": NAMES_NO_RECORD,
  "GET /api/tuning": NAMES_NO_RECORD,
  "POST /api/tuning": NAMES_NO_RECORD,
  "POST /api/tuning/reset": NAMES_NO_RECORD,
  "GET /api/tags": NAMES_NO_RECORD,
  "GET /api/deletions": NAMES_NO_RECORD,
  "POST /api/images": NAMES_NO_RECORD,
  "GET /api/decks": NAMES_NO_RECORD,
  "GET /api/folders": NAMES_NO_RECORD,

  "POST /api/decks": [
    {
      names: "their Folder to create it in",
      call: (ids) => ({
        method: "POST",
        path: "/api/decks",
        json: { name: "New", folderId: ids.folder },
      }),
    },
  ],
  "GET /api/decks/:id": [
    { names: "their Deck", call: (ids) => ({ method: "GET", path: `/api/decks/${ids.deck}` }) },
  ],
  "PATCH /api/decks/:id": [
    ...(
      [
        ["a new name", { name: "Renamed" }],
        ["a new description", { description: "New" }],
        ["a Desired retention", { desiredRetention: 80 }],
        ["Macros", { macros: [{ name: "\\R", definition: "\\mathbb{R}" }] }],
        ["an Answer mode", { answerMode: "write" }],
        [
          "Card prompt options",
          {
            cardPrompt: {
              language: "Spanish",
              count: 10,
              difficulty: "advanced",
              instructions: "",
            },
          },
        ],
        ["a move to the Root", { folderId: null }],
      ] as const
    ).map(([what, json]) => ({
      names: `their Deck, with ${what}`,
      call: (ids: Ids) => ({ method: "PATCH", path: `/api/decks/${ids.deck}`, json }),
    })),
    {
      names: "their Folder to move the User's own Deck into",
      call: (ids) => ({
        method: "PATCH",
        path: `/api/decks/${mine.deck}`,
        json: { folderId: ids.folder },
      }),
    },
    {
      names: "their Folder to move the User's own Deck into, replacing on a clash",
      call: (ids) => ({
        method: "PATCH",
        path: `/api/decks/${mine.deck}`,
        json: { folderId: ids.innerFolder, onClash: "replace" },
      }),
    },
  ],
  "DELETE /api/decks/:id": [
    { names: "their Deck", call: (ids) => ({ method: "DELETE", path: `/api/decks/${ids.deck}` }) },
  ],

  "POST /api/folders": [
    {
      names: "their Folder to create it in",
      call: (ids) => ({
        method: "POST",
        path: "/api/folders",
        json: { name: "New", parentId: ids.folder },
      }),
    },
  ],
  "GET /api/folders/:id": [
    {
      names: "their Folder",
      call: (ids) => ({ method: "GET", path: `/api/folders/${ids.folder}` }),
    },
    {
      names: "their Folder inside another",
      call: (ids) => ({ method: "GET", path: `/api/folders/${ids.innerFolder}` }),
    },
  ],
  "PATCH /api/folders/:id": [
    {
      names: "their Folder, with a new name",
      call: (ids) => ({
        method: "PATCH",
        path: `/api/folders/${ids.folder}`,
        json: { name: "Renamed" },
      }),
    },
    {
      names: "their Folder, with a move to the Root",
      call: (ids) => ({
        method: "PATCH",
        path: `/api/folders/${ids.innerFolder}`,
        json: { parentId: null },
      }),
    },
    {
      names: "their Folder to move the User's own Folder into",
      call: (ids) => ({
        method: "PATCH",
        path: `/api/folders/${mine.folder}`,
        json: { parentId: ids.folder },
      }),
    },
  ],
  "DELETE /api/folders/:id": [
    {
      names: "their Folder",
      call: (ids) => ({ method: "DELETE", path: `/api/folders/${ids.folder}` }),
    },
  ],

  "GET /api/decks/:deckId/cards": [
    {
      names: "their Deck",
      call: (ids) => ({ method: "GET", path: `/api/decks/${ids.deck}/cards` }),
    },
  ],
  "POST /api/decks/:deckId/cards": [
    {
      names: "their Deck to create it in",
      call: (ids) => ({ method: "POST", path: `/api/decks/${ids.deck}/cards`, json: card("New") }),
    },
  ],
  "POST /api/cards/move": [
    {
      names: "their Card, to the User's own Deck",
      call: (ids) => ({
        method: "POST",
        path: "/api/cards/move",
        json: { cardIds: [ids.card], deckId: mine.deck },
      }),
    },
    {
      names: "their Card beside the User's own, to the User's own Deck",
      call: (ids) => ({
        method: "POST",
        path: "/api/cards/move",
        json: { cardIds: [mine.card, ids.card], deckId: mine.deck },
      }),
    },
    {
      names: "their Deck, for the User's own Card",
      call: (ids) => ({
        method: "POST",
        path: "/api/cards/move",
        json: { cardIds: [mine.card], deckId: ids.deck },
      }),
    },
  ],
  "POST /api/cards/delete": [
    {
      names: "their Card",
      call: (ids) => ({ method: "POST", path: "/api/cards/delete", json: { cardIds: [ids.card] } }),
    },
    {
      names: "their Card beside the User's own",
      call: (ids) => ({
        method: "POST",
        path: "/api/cards/delete",
        json: { cardIds: [mine.card, ids.card] },
      }),
    },
  ],
  "GET /api/cards/:id": [
    { names: "their Card", call: (ids) => ({ method: "GET", path: `/api/cards/${ids.card}` }) },
  ],
  "PATCH /api/cards/:id": [
    {
      names: "their Card, with new sides and Tags",
      call: (ids) => ({
        method: "PATCH",
        path: `/api/cards/${ids.card}`,
        json: { front: "Changed", back: "Changed", tags: ["mine"], gradingNotes: "n" },
      }),
    },
    {
      names: "their Card, with a Progress reset",
      call: (ids) => ({
        method: "PATCH",
        path: `/api/cards/${ids.card}`,
        json: { resetProgress: true },
      }),
    },
  ],
  "DELETE /api/cards/:id": [
    { names: "their Card", call: (ids) => ({ method: "DELETE", path: `/api/cards/${ids.card}` }) },
  ],
  "GET /api/cards/:id/intervals": [
    {
      names: "their Card",
      call: (ids) => ({ method: "GET", path: `/api/cards/${ids.card}/intervals` }),
    },
  ],
  "GET /api/cards/:id/history": [
    {
      names: "their Card",
      call: (ids) => ({ method: "GET", path: `/api/cards/${ids.card}/history` }),
    },
  ],
  "POST /api/cards/:id/reviews": [
    {
      names: "their Card to rate",
      call: (ids) => ({
        method: "POST",
        path: `/api/cards/${ids.card}/reviews`,
        json: { rating: "good", durationMs: 1000 },
      }),
    },
  ],
  "DELETE /api/reviews/:id": [
    {
      names: "their Review to undo",
      call: (ids) => ({ method: "DELETE", path: `/api/reviews/${ids.review}` }),
    },
  ],
  "POST /api/cards/:cardId/grade": [
    {
      names: "their Card to grade",
      call: (ids) => ({
        method: "POST",
        path: `/api/cards/${ids.card}/grade`,
        json: { answer: "x" },
      }),
    },
  ],
  "POST /api/cards/:cardId/chat": [
    {
      names: "their Card to ask about",
      call: (ids) => ({
        method: "POST",
        path: `/api/cards/${ids.card}/chat`,
        json: { answer: "x", grade: GRADE, messages: [{ role: "user", text: "Why?" }] },
      }),
    },
  ],

  "POST /api/deletions/:id/restore": [
    {
      names: "their Deletion",
      call: (ids) => ({ method: "POST", path: `/api/deletions/${ids.deletion}/restore` }),
    },
  ],
  "POST /api/deletions/restore": [
    {
      names: "their Deletion",
      call: (ids) => ({
        method: "POST",
        path: "/api/deletions/restore",
        json: { deletionIds: [ids.deletion] },
      }),
    },
    {
      names: "their Deletion beside the User's own",
      call: (ids) => ({
        method: "POST",
        path: "/api/deletions/restore",
        json: { deletionIds: [mine.deletion, ids.deletion] },
      }),
    },
  ],
  "DELETE /api/deletions/:id": [
    {
      names: "their Deletion to remove permanently",
      call: (ids) => ({ method: "DELETE", path: `/api/deletions/${ids.deletion}` }),
    },
  ],

  "POST /api/decks/:deckId/imports": [
    {
      names: "their Deck to import into",
      call: (ids) => ({
        method: "POST",
        path: `/api/decks/${ids.deck}/imports?kind=paste`,
        raw: { body: cardFile([card("Imported")]), type: "application/json" },
      }),
    },
  ],
  "GET /api/decks/:deckId/imports": [
    {
      names: "their Deck's Import history",
      call: (ids) => ({ method: "GET", path: `/api/decks/${ids.deck}/imports` }),
    },
  ],
  "GET /api/imports/:id": [
    {
      names: "their unconfirmed Import",
      call: (ids) => ({ method: "GET", path: `/api/imports/${ids.unconfirmedImport}` }),
    },
    {
      names: "their confirmed Import",
      call: (ids) => ({ method: "GET", path: `/api/imports/${ids.confirmedImport}` }),
    },
  ],
  "GET /api/imports/:id/images/:file": [
    {
      names: "their Import's staged image",
      call: (ids) => ({
        method: "GET",
        path: `/api/imports/${ids.unconfirmedImport}/images/${ids.stagedImage}`,
      }),
    },
  ],
  "POST /api/imports/:id/confirm": [
    {
      names: "their unconfirmed Import",
      call: (ids) => ({
        method: "POST",
        path: `/api/imports/${ids.unconfirmedImport}/confirm`,
        json: { cards: [{ number: 1, ...card("Staged", "![](images/a.png)") }] },
      }),
    },
  ],
  "POST /api/imports/:id/undo": [
    {
      names: "their confirmed Import",
      call: (ids) => ({ method: "POST", path: `/api/imports/${ids.confirmedImport}/undo` }),
    },
  ],

  "PUT /api/decks/:deckId/plan": [
    {
      names: "their Deck",
      call: (ids) => ({
        method: "PUT",
        path: `/api/decks/${ids.deck}/plan`,
        json: { deadline: DEADLINE, dailyMinutes: 45 },
      }),
    },
  ],
  "DELETE /api/decks/:deckId/plan": [
    {
      names: "their Deck",
      call: (ids) => ({ method: "DELETE", path: `/api/decks/${ids.deck}/plan` }),
    },
  ],
  "GET /api/decks/:deckId/plan/check": [
    {
      names: "their Deck",
      call: (ids) => ({
        method: "GET",
        path: `/api/decks/${ids.deck}/plan/check?deadline=${DEADLINE}&dailyMinutes=45`,
      }),
    },
  ],
  "GET /api/decks/:deckId/tuning": [
    {
      names: "their Deck",
      call: (ids) => ({ method: "GET", path: `/api/decks/${ids.deck}/tuning` }),
    },
  ],
  "GET /api/decks/:deckId/statistics": [
    {
      names: "their Deck",
      call: (ids) => ({ method: "GET", path: `/api/decks/${ids.deck}/statistics?range=all` }),
    },
  ],
  "GET /api/decks/:deckId/export": [
    {
      names: "their Deck",
      call: (ids) => ({ method: "GET", path: `/api/decks/${ids.deck}/export` }),
    },
  ],
  "GET /api/decks/:deckId/study/next": [
    {
      names: "their Deck",
      call: (ids) => ({ method: "GET", path: `/api/decks/${ids.deck}/study/next` }),
    },
    {
      names: "their Deck, after their Card",
      call: (ids) => ({
        method: "GET",
        path: `/api/decks/${ids.deck}/study/next?after=${ids.card}&reviewsShown=1`,
      }),
    },
  ],
  "GET /api/decks/:deckId/study/overview": [
    {
      names: "their Deck",
      call: (ids) => ({ method: "GET", path: `/api/decks/${ids.deck}/study/overview` }),
    },
  ],
  "GET /api/images/:file": [
    { names: "their Image", call: (ids) => ({ method: "GET", path: `/api/images/${ids.image}` }) },
  ],
};

/** What Hono lists of an app's routes. */
type Routed = { routes: readonly { method: string; path: string }[] };

/** The app's signed-in routes, as `"METHOD /path"`: every one but the public ones and middleware. */
const signedInRoutes = (app: Routed) => [
  ...new Set(
    app.routes
      .filter((route) => route.method !== "ALL")
      .map((route) => `${route.method} ${route.path}`)
      .filter((route) => !PUBLIC_ROUTES.has(route)),
  ),
];

/** The app's signed-in routes `ROUTES` doesn't list. */
const unlisted = (app: Routed) => signedInRoutes(app).filter((route) => !(route in ROUTES));

/** Sends `call` as the signed-in User, or as `as`; answers its status and its body, byte for byte. */
async function send({ method, path, json, raw }: Call, as = cookie) {
  const headers: Record<string, string> = { origin: ORIGIN, cookie: as };
  let body: string | Uint8Array | undefined;
  if (json !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(json);
  } else if (raw !== undefined) {
    headers["content-type"] = raw.type;
    body = raw.body;
  }
  const res = await booted.app.request(path, { method, headers, body });
  // latin1 maps each byte to one character, so equal strings are equal bytes.
  return { status: res.status, body: Buffer.from(await res.arrayBuffer()).toString("latin1") };
}

/** A JSON request of the signed-in User's that must succeed; answers its body. */
async function sendOk(method: string, path: string, json?: unknown): Promise<unknown> {
  const res = await send({ method, path, json });
  if (res.status >= 300) throw new Error(`${method} ${path} answered ${res.status}: ${res.body}`);
  return JSON.parse(res.body);
}

/** Every row of the other User's, in every table that has a User: their `user` row, and each row with their `user_id`. */
function theirRows() {
  const sqlite = new SQLite(join(dataDir, "banki.db"), { readonly: true });
  try {
    const tables = sqlite
      .query<{ name: string }, []>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .all();
    const rows: Record<string, unknown[]> = {};
    for (const { name } of tables) {
      const columns = sqlite
        .query<{ name: string }, []>(`PRAGMA table_info("${name}")`)
        .all()
        .map((column) => column.name);
      const owner = name === "user" ? "id" : columns.includes("user_id") ? "user_id" : undefined;
      if (owner === undefined) continue;
      rows[name] = sqlite
        .query(`SELECT rowid AS __rowid, * FROM "${name}" WHERE "${owner}" = ? ORDER BY rowid`)
        .all(theirUserId);
    }
    return rows;
  } finally {
    sqlite.close();
  }
}

/** Every file under the data directory's uploads and imports, with its bytes. */
function files() {
  const found: Record<string, string> = {};
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else found[relative(dataDir, path)] = readFileSync(path).toString("base64");
    }
  };
  walk(uploadsDirOf(dataDir));
  walk(importsDirOf(dataDir));
  return found;
}

/** Makes another User, straight in the database, with one of everything a route can name. */
function makeTheirs(): Ids {
  const opened = openDatabase(dataDir);
  try {
    const { db } = opened;
    const userId = insertOtherUser(db);
    theirUserId = userId;
    const folders = createFolderRepository(db);
    const outer = folders.create(userId, { name: "Theirs", parentId: null });
    if (typeof outer === "string") throw new Error(outer);
    const inner = folders.create(userId, { name: "Inner", parentId: outer.id });
    if (typeof inner === "string") throw new Error(inner);
    const deck = createDeckRepository(db).create(userId, {
      name: "Theirs",
      description: null,
      folderId: inner.id,
    });
    if (typeof deck === "string") throw new Error(deck);
    // Their Deck is also named as the User's own is, so a move into its Folder would clash.
    const clashing = createDeckRepository(db).create(userId, {
      name: "Mine",
      description: null,
      folderId: inner.id,
    });
    if (typeof clashing === "string") throw new Error(clashing);

    const stored = createImageRepository(db, uploadsDirOf(dataDir)).store(userId, PNG);
    if (!("reference" in stored)) throw new Error(stored.message);
    const cards = createCardRepository(db);
    const theirCard = cards.create(userId, deck.id, {
      front: "Their front",
      back: `![](${stored.reference})`,
      tags: ["theirs"],
      gradingNotes: "Their notes",
    });
    if (typeof theirCard === "string" || "deckFull" in theirCard) throw new Error("no Card");
    const reviews = createReviewRepository(db);
    reviews.rate(userId, theirCard.id, { rating: "good", durationMs: 1000 });
    resetProgress(db, userId, theirCard.id, new Date());
    const newest = reviews.rate(userId, theirCard.id, { rating: "again", durationMs: 2000 });
    if (newest === "not_found") throw new Error("not rated");

    const gone = cards.create(userId, deck.id, { front: "Gone", back: "b" });
    if (typeof gone === "string" || "deckFull" in gone) throw new Error("no Card");
    const deletion = cards.softDelete(userId, gone.id);
    if (deletion === undefined) throw new Error("not deleted");

    const imports = createImportRepository(db, importsDirOf(dataDir), uploadsDirOf(dataDir));
    const confirmed = imports.create(userId, deck.id, {
      bytes: new TextEncoder().encode(cardFile([card("Imported one"), card("Imported two")])),
      kind: "file",
      fileName: "theirs.json",
    });
    if (confirmed === "not_found" || "problems" in confirmed) throw new Error("not imported");
    imports.confirm(userId, confirmed.id, [
      { number: 1, ...card("Imported one") },
      { number: 2, ...card("Imported two") },
    ]);
    const unconfirmed = imports.create(userId, deck.id, {
      bytes: makeZip([
        { name: "cards.json", data: cardFile([card("Staged", "![](images/a.png)")]) },
        { name: "images/a.png", data: PNG },
      ]),
      kind: "file",
      fileName: "theirs.zip",
    });
    if (unconfirmed === "not_found" || "problems" in unconfirmed) throw new Error("not staged");

    db.run(
      sql`INSERT INTO plan (id, user_id, deck_id, deadline, daily_minutes, created_at, updated_at) VALUES ('their-plan', ${userId}, ${deck.id}, ${DEADLINE}, 30, 0, 0)`,
    );
    db.run(
      sql`INSERT INTO parameter_tuning (id, user_id, ran_at, trigger, review_count, outcome, deck_id) VALUES ('their-tuning', ${userId}, 0, 'manual', 2, 'kept', ${deck.id})`,
    );

    return {
      folder: outer.id,
      innerFolder: inner.id,
      deck: deck.id,
      card: theirCard.id,
      deletion,
      review: newest.review.id,
      unconfirmedImport: unconfirmed.id,
      stagedImage: "a.png",
      confirmedImport: confirmed.id,
      image: stored.reference.slice("images/".length),
    };
  } finally {
    opened.close();
  }
}

beforeAll(async () => {
  tempDir = mkdtempSync(join(tmpdir(), "banki-isolation-"));
  dataDir = join(tempDir, "data");
  booted = createTestApp(dataDir, {}, { openRouterFetch });
  cookie = await setUp(booted);
  // An API key, so that grading another User's Card would get as far as OpenRouter.
  await sendOk("PUT", "/api/settings/api-key", { apiKey: "sk-or-v1-isolation" });
  const folder = FolderResponse.parse(await sendOk("POST", "/api/folders", { name: "Mine" }));
  const deck = DeckResponse.parse(await sendOk("POST", "/api/decks", { name: "Mine" }));
  const myCard = CardResponse.parse(
    await sendOk("POST", `/api/decks/${deck.id}/cards`, card("My front")),
  );
  const gone = CardResponse.parse(
    await sendOk("POST", `/api/decks/${deck.id}/cards`, card("Gone")),
  );
  const { deletionId } = z
    .object({ deletionId: z.string() })
    .parse(await sendOk("DELETE", `/api/cards/${gone.id}`));
  mine = { deck: deck.id, folder: folder.id, card: myCard.id, deletion: deletionId };
  theirs = makeTheirs();
  member = await invite(booted.app, cookie, { email: "member@example.com" });
  const made = CreateInviteResponse.parse(
    await sendOk("POST", "/api/admin/invites", { note: "pending" }),
  );
  adminIds = { user: theirUserId, invite: made.invite.id };
});

afterAll(() => {
  booted.close();
  rmSync(tempDir, { recursive: true, force: true });
});

describe("the isolation table", () => {
  test("lists every signed-in route, and only those", () => {
    const routes = signedInRoutes(booted.app);

    expect(unlisted(booted.app)).toEqual([]);
    expect(Object.keys(ROUTES).filter((route) => !routes.includes(route))).toEqual([]);
  });

  test("notices a signed-in route it doesn't list", () => {
    const grown = new Hono<SignedInEnv>().route("/", booted.app);
    grown.get("/api/decks/:deckId/new", (c) => c.body(null, 204));
    grown.get("/api/health", (c) => c.body(null, 204));

    expect(unlisted(grown)).toEqual(["GET /api/decks/:deckId/new"]);
  });
});

const CASES = Object.entries(ROUTES).flatMap(([route, cases]) =>
  cases === NAMES_NO_RECORD || "adminOnly" in cases ? [] : cases.map((one) => ({ route, ...one })),
);

const ADMIN_CASES = Object.entries(ROUTES).flatMap(([route, cases]) =>
  cases !== NAMES_NO_RECORD && "adminOnly" in cases ? [{ route, call: cases.adminOnly }] : [],
);

describe.each(ADMIN_CASES)("$route as a User who isn't the Admin", ({ call }) => {
  test("answers as an unknown path does, and changes nothing", async () => {
    const before = await sendOk("GET", "/api/admin");
    const rows = theirRows();

    const asMember = await send(call(adminIds), member);
    const unknown = await send({ ...call(adminIds), path: "/api/no-such-path" }, member);

    expect(asMember).toEqual(unknown);
    expect(asMember.status).toBe(404);
    expect(ApiError.parse(JSON.parse(asMember.body)).error.code).toBe("not_found");
    expect(await sendOk("GET", "/api/admin")).toEqual(before);
    expect(theirRows()).toEqual(rows);
  });
});

describe.each(CASES)("$route with $names", ({ call }) => {
  test("answers as for an unknown one, and changes nothing of theirs", async () => {
    const rows = theirRows();
    const stored = files();
    reached.length = 0;

    const forTheirs = await send(call(theirs));
    const forUnknown = await send(call(UNKNOWN));

    expect(forTheirs).toEqual(forUnknown);
    expect(forTheirs.status).toBe(404);
    expect(ApiError.parse(JSON.parse(forTheirs.body)).error.code).toBe("not_found");
    expect(theirRows()).toEqual(rows);
    expect(files()).toEqual(stored);
    // Grading and the Follow-up chat answer before any API-key check or OpenRouter call.
    expect(reached).toEqual([]);
  });
});
