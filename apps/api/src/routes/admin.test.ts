import { Database as SQLite } from "bun:sqlite";
import { afterEach, describe, expect, setSystemTime, test } from "bun:test";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  AdminOverview,
  CardResponse,
  CreateInviteResponse,
  DeckResponse,
  ImageUploadResponse,
  INVITE_LIFETIME_MS,
  RESET_LINK_LIFETIME_MS,
  ResetLinkResponse,
} from "@banki/shared";
import { importsDirOf, uploadsDirOf } from "../db/database";
import {
  type App,
  bootApps,
  codeOf,
  EMAIL,
  get,
  invite,
  ORIGIN,
  PASSWORD,
  post,
  send,
  setUp,
  signIn,
} from "../testing/app";
import { makeZip } from "../testing/zip";

// The Admin screen's routes (ADR-0037). That no one but the Admin reaches
// them is in isolation.test.ts.

const { boot, dataDir } = bootApps();

afterEach(() => setSystemTime());

const OLA = "ola@example.com";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);

async function setUpApp() {
  const booted = boot();
  const admin = await setUp(booted);
  return { app: booted.app, admin, booted };
}

/** A link's token, the last part of its URL. */
const token = (url: string) => url.slice(url.lastIndexOf("/") + 1);

const overview = async (app: App, admin: string) =>
  AdminOverview.parse(await (await get(app, "/api/admin", admin)).json());

const idOf = async (app: App, admin: string, email: string) => {
  const found = (await overview(app, admin)).users.find((user) => user.email === email);
  if (found === undefined) throw new Error(`No User ${email}`);
  return found.id;
};

describe("GET /api/admin", () => {
  test("lists the Admin alone, and no Invites, right after Setup", async () => {
    const { app, admin } = await setUpApp();

    const { users, invites } = await overview(app, admin);

    expect(users).toEqual([
      {
        id: expect.any(String),
        email: EMAIL,
        joinedAt: expect.any(String),
        admin: true,
        resetLinkExpiresAt: null,
      },
    ]);
    expect(invites).toEqual([]);
  });

  test("lists every User, the Admin first, with nothing of their data", async () => {
    const { app, admin } = await setUpApp();
    await invite(app, admin, { email: "zed@example.com" });
    await invite(app, admin, { email: "amy@example.com" });

    const { users } = await overview(app, admin);

    expect(users.map(({ email, admin: isAdmin }) => [email, isAdmin])).toEqual([
      [EMAIL, true],
      ["zed@example.com", false],
      ["amy@example.com", false],
    ]);
    expect(Object.keys(users[1] ?? {}).toSorted()).toEqual(
      ["admin", "email", "id", "joinedAt", "resetLinkExpiresAt"].toSorted(),
    );
  });
});

describe("POST /api/admin/invites", () => {
  test("makes an Invite with a note, listed as pending, with a link shown once", async () => {
    const { app, admin } = await setUpApp();

    const res = await send(app, "POST", "/api/admin/invites", { note: "  for Ola " }, admin);

    expect(res.status).toBe(201);
    const made = CreateInviteResponse.parse(await res.json());
    expect(made.url).toMatch(new RegExp(`^${ORIGIN}/invite/[A-Za-z0-9_-]{43}$`));
    expect(made.invite.note).toBe("for Ola");
    expect(Date.parse(made.invite.expiresAt) - Date.parse(made.invite.createdAt)).toBe(
      INVITE_LIFETIME_MS,
    );
    const { invites } = await overview(app, admin);
    expect(invites).toEqual([made.invite]);
    expect(JSON.stringify(await overview(app, admin))).not.toContain(made.url.slice(-43));
  });

  test("makes one with no note, or a blank one", async () => {
    const { app, admin } = await setUpApp();

    const none = await send(app, "POST", "/api/admin/invites", {}, admin);
    const blank = await send(app, "POST", "/api/admin/invites", { note: "   " }, admin);

    expect(CreateInviteResponse.parse(await none.json()).invite.note).toBeNull();
    expect(CreateInviteResponse.parse(await blank.json()).invite.note).toBeNull();
  });

  test("takes a note of up to 60 characters, and refuses a longer one", async () => {
    const { app, admin } = await setUpApp();

    const fits = await send(app, "POST", "/api/admin/invites", { note: "x".repeat(60) }, admin);
    const over = await send(app, "POST", "/api/admin/invites", { note: "x".repeat(61) }, admin);

    expect(fits.status).toBe(201);
    expect(over.status).toBe(400);
    expect((await overview(app, admin)).invites).toHaveLength(1);
  });

  test("lists the pending ones newest first, and not the expired ones", async () => {
    const { app, admin } = await setUpApp();
    await send(app, "POST", "/api/admin/invites", { note: "old" }, admin);
    setSystemTime(new Date(Date.now() + INVITE_LIFETIME_MS - 1000));
    await send(app, "POST", "/api/admin/invites", { note: "newer" }, admin);
    await send(app, "POST", "/api/admin/invites", { note: "newest" }, admin);

    expect((await overview(app, admin)).invites.map((one) => one.note)).toEqual([
      "newest",
      "newer",
      "old",
    ]);
    setSystemTime(new Date(Date.now() + 2000));
    expect((await overview(app, admin)).invites.map((one) => one.note)).toEqual([
      "newest",
      "newer",
    ]);
  });
});

describe("DELETE /api/admin/invites/:id", () => {
  test("cancels a pending Invite, leaving no row", async () => {
    const { app, admin } = await setUpApp();
    const made = CreateInviteResponse.parse(
      await (await send(app, "POST", "/api/admin/invites", {}, admin)).json(),
    );

    const res = await send(app, "DELETE", `/api/admin/invites/${made.invite.id}`, undefined, admin);

    expect(res.status).toBe(204);
    expect((await overview(app, admin)).invites).toEqual([]);
    expect(rowCount("invite")).toBe(0);
    const again = await send(
      app,
      "DELETE",
      `/api/admin/invites/${made.invite.id}`,
      undefined,
      admin,
    );
    expect(again.status).toBe(404);
  });
});

describe("a Reset link", () => {
  test("is made for another User, shown once, and listed by its expiry", async () => {
    const { app, admin } = await setUpApp();
    await invite(app, admin, { email: OLA });
    const ola = await idOf(app, admin, OLA);

    const res = await send(app, "POST", `/api/admin/users/${ola}/reset-link`, undefined, admin);

    expect(res.status).toBe(201);
    const made = ResetLinkResponse.parse(await res.json());
    expect(made.url).toMatch(new RegExp(`^${ORIGIN}/reset-password/[A-Za-z0-9_-]{43}$`));
    const listed = (await overview(app, admin)).users.find((user) => user.id === ola);
    expect(listed?.resetLinkExpiresAt).toBe(made.expiresAt);
    expect(Date.parse(made.expiresAt) - Date.now()).toBeLessThanOrEqual(RESET_LINK_LIFETIME_MS);
  });

  test("isn't made for the Admin themself, nor for an unknown User", async () => {
    const { app, admin } = await setUpApp();
    const me = await idOf(app, admin, EMAIL);

    const own = await send(app, "POST", `/api/admin/users/${me}/reset-link`, undefined, admin);
    const unknown = await send(app, "POST", "/api/admin/users/nobody/reset-link", undefined, admin);

    expect(own.status).toBe(409);
    expect(await codeOf(own)).toBe("own_user");
    expect(unknown.status).toBe(404);
    expect(rowCount("reset_link")).toBe(0);
  });

  test("a new one replaces the User's old one", async () => {
    const { app, admin } = await setUpApp();
    await invite(app, admin, { email: OLA });
    const ola = await idOf(app, admin, OLA);
    const make = async () =>
      ResetLinkResponse.parse(
        await (
          await send(app, "POST", `/api/admin/users/${ola}/reset-link`, undefined, admin)
        ).json(),
      );
    const old = await make();
    setSystemTime(new Date(Date.now() + 60_000));
    const fresh = await make();

    expect(rowCount("reset_link")).toBe(1);
    expect((await post(app, "/api/reset-links/check", { token: token(old.url) })).status).toBe(410);
    expect((await post(app, "/api/reset-links/check", { token: token(fresh.url) })).status).toBe(
      200,
    );
  });

  test("is cancelled, leaving no row", async () => {
    const { app, admin } = await setUpApp();
    await invite(app, admin, { email: OLA });
    const ola = await idOf(app, admin, OLA);
    await send(app, "POST", `/api/admin/users/${ola}/reset-link`, undefined, admin);

    const res = await send(app, "DELETE", `/api/admin/users/${ola}/reset-link`, undefined, admin);

    expect(res.status).toBe(204);
    expect(rowCount("reset_link")).toBe(0);
    expect((await overview(app, admin)).users[1]?.resetLinkExpiresAt).toBeNull();
    expect(
      (await send(app, "DELETE", `/api/admin/users/${ola}/reset-link`, undefined, admin)).status,
    ).toBe(404);
  });

  test("used, leaves no row", async () => {
    const { app, admin } = await setUpApp();
    await invite(app, admin, { email: OLA });
    const ola = await idOf(app, admin, OLA);
    const { url } = ResetLinkResponse.parse(
      await (
        await send(app, "POST", `/api/admin/users/${ola}/reset-link`, undefined, admin)
      ).json(),
    );

    await post(app, "/api/reset-links/use", {
      token: url.slice(url.lastIndexOf("/") + 1),
      password: "a new password",
    });

    expect(rowCount("reset_link")).toBe(0);
  });
});

describe("DELETE /api/admin/users/:id", () => {
  test("isn't allowed for the Admin themself, nor answers for an unknown User", async () => {
    const { app, admin } = await setUpApp();
    const me = await idOf(app, admin, EMAIL);

    const own = await send(app, "DELETE", `/api/admin/users/${me}`, undefined, admin);
    const unknown = await send(app, "DELETE", "/api/admin/users/nobody", undefined, admin);

    expect(own.status).toBe(409);
    expect(await codeOf(own)).toBe("own_user");
    expect(unknown.status).toBe(404);
    expect((await get(app, "/api/me", admin)).status).toBe(200);
  });

  test("deletes every row of the User's, signs them out everywhere, and deletes their files", async () => {
    const { app, admin } = await setUpApp();
    const theirs = await invite(app, admin, { email: OLA });
    const ola = await idOf(app, admin, OLA);
    // Something of everything: a Deck, an Image a Card refers to, a Review, a
    // staged Import with an image, a Deletion, Settings and a Reset link.
    const deck = DeckResponse.parse(
      await (await send(app, "POST", "/api/decks", { name: "Hers" }, theirs)).json(),
    );
    const upload = await app.request("/api/images", {
      method: "POST",
      headers: { "content-type": "image/png", origin: ORIGIN, cookie: theirs },
      body: PNG,
    });
    const image = ImageUploadResponse.parse(await upload.json());
    const card = CardResponse.parse(
      await (
        await send(
          app,
          "POST",
          `/api/decks/${deck.id}/cards`,
          { front: "f", back: `![](${image.reference})`, tags: ["t"], gradingNotes: null },
          theirs,
        )
      ).json(),
    );
    await send(
      app,
      "POST",
      `/api/cards/${card.id}/reviews`,
      { rating: "good", durationMs: 1000 },
      theirs,
    );
    await send(app, "PATCH", "/api/settings", { dayStartHour: 5 }, theirs);
    const staged = await app.request(`/api/decks/${deck.id}/imports?kind=file&fileName=a.zip`, {
      method: "POST",
      headers: { "content-type": "application/zip", origin: ORIGIN, cookie: theirs },
      body: makeZip([
        {
          name: "cards.json",
          data: JSON.stringify({
            $schema: null,
            format: "banki",
            version: 1,
            macros: [],
            cards: [{ front: "s", back: "![](images/a.png)", tags: [], gradingNotes: null }],
          }),
        },
        { name: "images/a.png", data: PNG },
      ]),
    });
    expect(staged.status).toBeLessThan(300);
    const gone = DeckResponse.parse(
      await (await send(app, "POST", "/api/decks", { name: "Gone" }, theirs)).json(),
    );
    await send(app, "DELETE", `/api/decks/${gone.id}`, undefined, theirs);
    await send(app, "POST", `/api/admin/users/${ola}/reset-link`, undefined, admin);
    expect(rowsOf(ola)).not.toEqual({});
    expect(readdirSync(importsDirOf(dataDir()))).not.toEqual([]);
    const adminRows = rowsOf(await idOf(app, admin, EMAIL));

    const res = await send(app, "DELETE", `/api/admin/users/${ola}`, undefined, admin);

    expect(res.status).toBe(204);
    expect(rowsOf(ola)).toEqual({});
    expect(rowsOf(await idOf(app, admin, EMAIL))).toEqual(adminRows);
    expect(readdirSync(uploadsDirOf(dataDir()))).toEqual([]);
    expect(readdirSync(importsDirOf(dataDir()))).toEqual([]);
    expect(existsSync(join(uploadsDirOf(dataDir()), image.reference))).toBe(false);
    // Their browser gets a plain 401, and signing in fails like a wrong Password.
    const after = await get(app, "/api/decks", theirs);
    expect(after.status).toBe(401);
    expect(await codeOf(after)).toBe("unauthorized");
    expect((await signIn(app, { email: OLA, password: PASSWORD })).status).toBe(401);
    expect((await overview(app, admin)).users.map((user) => user.email)).toEqual([EMAIL]);
  });
});

describe("the hourly sweep", () => {
  test("deletes the expired Invites and Reset links, and leaves the pending ones", async () => {
    const { app, admin, booted } = await setUpApp();
    await invite(app, admin, { email: OLA });
    const ola = await idOf(app, admin, OLA);
    await send(app, "POST", "/api/admin/invites", { note: "expires" }, admin);
    await send(app, "POST", `/api/admin/users/${ola}/reset-link`, undefined, admin);
    setSystemTime(new Date(Date.now() + INVITE_LIFETIME_MS - 1000));
    await send(app, "POST", "/api/admin/invites", { note: "stays" }, admin);

    const swept = booted.sweepLinks(new Date(Date.now() + 2000));

    expect(swept).toEqual({ invites: 1, resetLinks: 1 });
    expect(rowCount("invite")).toBe(1);
    expect(rowCount("reset_link")).toBe(0);
  });
});

/** How many rows `table` holds. */
function rowCount(table: string): number {
  const sqlite = new SQLite(join(dataDir(), "banki.db"), { readonly: true });
  try {
    return sqlite.query<{ n: number }, []>(`SELECT count(*) AS n FROM "${table}"`).get()?.n ?? 0;
  } finally {
    sqlite.close();
  }
}

/** Every row the User `userId` has, by table: their `user` row and each row with their `user_id`. */
function rowsOf(userId: string): Record<string, number> {
  const sqlite = new SQLite(join(dataDir(), "banki.db"), { readonly: true });
  try {
    const rows: Record<string, number> = {};
    const tables = sqlite
      .query<{ name: string }, []>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
      )
      .all();
    for (const { name } of tables) {
      const columns = sqlite
        .query<{ name: string }, []>(`PRAGMA table_info("${name}")`)
        .all()
        .map((column) => column.name);
      const owner = name === "user" ? "id" : columns.includes("user_id") ? "user_id" : undefined;
      if (owner === undefined) continue;
      const n =
        sqlite
          .query<{ n: number }, [string]>(
            `SELECT count(*) AS n FROM "${name}" WHERE "${owner}" = ?`,
          )
          .get(userId)?.n ?? 0;
      if (n > 0) rows[name] = n;
    }
    return rows;
  } finally {
    sqlite.close();
  }
}
