import { afterEach, describe, expect, setSystemTime, test } from "bun:test";
import {
  AdminOverview,
  ApiError,
  CreateInviteResponse,
  DEAD_LINK_MESSAGE,
  MeResponse,
  ResetLinkCheckResponse,
  ResetLinkResponse,
} from "@banki/shared";
import {
  type App,
  bootApps,
  cookiesFrom,
  EMAIL,
  freshIp,
  get,
  invite,
  PASSWORD,
  post,
  send,
  setUp,
  signIn,
} from "../testing/app";

// The public routes behind an Invite's and a Reset link's pages (ADR-0037).

const { boot } = bootApps();

afterEach(() => setSystemTime());

const NEW_EMAIL = "ola@example.com";
const NEW_PASSWORD = "a password of her own";
const DAY_MS = 24 * 60 * 60 * 1000;

/** A fresh app that Setup is done on, and the Admin's cookie. */
async function setUpApp() {
  const booted = boot();
  const admin = await setUp(booted);
  return { app: booted.app, admin, booted };
}

const tokenOf = (url: string) => url.slice(url.lastIndexOf("/") + 1);

/** Makes an Invite as the Admin; answers its token. */
async function makeInvite(app: App, admin: string, note?: string) {
  const res = await send(
    app,
    "POST",
    "/api/admin/invites",
    note === undefined ? {} : { note },
    admin,
  );
  expect(res.status).toBe(201);
  return tokenOf(CreateInviteResponse.parse(await res.json()).url);
}

/** Makes a Reset link for the User `userId` as the Admin; answers its token. */
async function makeResetLink(app: App, admin: string, userId: string) {
  const res = await send(app, "POST", `/api/admin/users/${userId}/reset-link`, undefined, admin);
  expect(res.status).toBe(201);
  return tokenOf(ResetLinkResponse.parse(await res.json()).url);
}

/** The id of the User who signs in with `email`, from the Admin screen. */
async function userIdOf(app: App, admin: string, email: string) {
  const res = await get(app, "/api/admin", admin);
  const { users } = AdminOverview.parse(await res.json());
  const found = users.find((user) => user.email === email);
  if (found === undefined) throw new Error(`No User ${email}`);
  return found.id;
}

const checkInvite = (app: App, token: string, ip?: string) =>
  post(app, "/api/invites/check", { token }, { ip });
const accept = (app: App, token: string, email = NEW_EMAIL, ip?: string) =>
  post(app, "/api/invites/accept", { token, email, password: NEW_PASSWORD }, { ip });
const checkReset = (app: App, token: string, ip?: string) =>
  post(app, "/api/reset-links/check", { token }, { ip });
const useReset = (app: App, token: string, password = NEW_PASSWORD, ip?: string) =>
  post(app, "/api/reset-links/use", { token, password }, { ip });

/** The status and body every dead link answers. */
const DEAD = { status: 410, body: { error: { code: "dead_link", message: DEAD_LINK_MESSAGE } } };
const answer = async (res: Response) => ({ status: res.status, body: await res.json() });

describe("an Invite", () => {
  test("checks out while it is pending", async () => {
    const { app, admin } = await setUpApp();
    const token = await makeInvite(app, admin);

    expect((await checkInvite(app, token)).status).toBe(204);
  });

  test("accepted, creates a User who isn't the Admin, signs them in, and is used up", async () => {
    const { app, admin } = await setUpApp();
    const token = await makeInvite(app, admin, "for Ola");

    const res = await accept(app, token, "  Ola@Example.com ");

    expect(res.status).toBe(204);
    const me = await get(app, "/api/me", cookiesFrom(res));
    expect(MeResponse.parse(await me.json())).toEqual({ email: NEW_EMAIL, admin: false });
    expect((await signIn(app, { email: NEW_EMAIL, password: NEW_PASSWORD })).status).toBe(200);
    expect(await answer(await checkInvite(app, token))).toEqual(DEAD);
    expect(await answer(await accept(app, token, "someone.else@example.com"))).toEqual(DEAD);
  });

  test("accepted twice at once, creates one User", async () => {
    const { app, admin } = await setUpApp();
    const token = await makeInvite(app, admin);

    const [first, second] = await Promise.all([
      accept(app, token, "first@example.com"),
      accept(app, token, "second@example.com"),
    ]);

    expect([first.status, second.status].toSorted((a, b) => a - b)).toEqual([204, 410]);
    const { users } = AdminOverview.parse(await (await get(app, "/api/admin", admin)).json());
    expect(users).toHaveLength(2);
  });

  test("refuses an Email already in use, as Settings does, and stays usable", async () => {
    const { app, admin } = await setUpApp();
    const token = await makeInvite(app, admin);

    const res = await accept(app, token, EMAIL.toUpperCase());

    expect(res.status).toBe(409);
    expect(ApiError.parse(await res.json()).error.code).toBe("email_taken");
    expect(res.headers.getSetCookie()).toEqual([]);
    expect((await checkInvite(app, token)).status).toBe(204);
    expect((await accept(app, token)).status).toBe(204);
  });

  test("refuses an Email that isn't one, or a Password of the wrong length", async () => {
    const { app, admin } = await setUpApp();
    const token = await makeInvite(app, admin);

    const bad = await accept(app, token, "not an email");
    const short = await post(app, "/api/invites/accept", {
      token,
      email: NEW_EMAIL,
      password: "short",
    });

    expect(bad.status).toBe(400);
    expect(ApiError.parse(await bad.json()).error.code).toBe("invalid_email");
    expect(short.status).toBe(400);
    expect((await checkInvite(app, token)).status).toBe(204);
  });

  test("answers as any dead link once cancelled, expired or unknown", async () => {
    const { app, admin } = await setUpApp();
    const cancelled = await makeInvite(app, admin);
    const { invites } = AdminOverview.parse(await (await get(app, "/api/admin", admin)).json());
    await send(app, "DELETE", `/api/admin/invites/${invites[0]?.id}`, undefined, admin);
    const expired = await makeInvite(app, admin);
    const live = await makeInvite(app, admin);

    setSystemTime(new Date(Date.now() + 7 * DAY_MS + 1));
    for (const token of [cancelled, expired, "unknown-token"]) {
      expect(await answer(await checkInvite(app, token))).toEqual(DEAD);
      expect(await answer(await accept(app, token))).toEqual(DEAD);
    }
    expect(await answer(await checkInvite(app, live))).toEqual(DEAD);
  });

  test("still works just before its 7 days are up", async () => {
    const { app, admin } = await setUpApp();
    const token = await makeInvite(app, admin);

    setSystemTime(new Date(Date.now() + 7 * DAY_MS - 60_000));

    expect((await checkInvite(app, token)).status).toBe(204);
  });
});

/** An app with the Admin and Ola, signed in on two devices; Ola's id and cookies. */
async function withOla() {
  const setUpOne = await setUpApp();
  const { app, admin } = setUpOne;
  const first = await invite(app, admin, { email: NEW_EMAIL, password: PASSWORD });
  const second = cookiesFrom(await signIn(app, { email: NEW_EMAIL, password: PASSWORD }));
  return { ...setUpOne, ola: await userIdOf(app, admin, NEW_EMAIL), devices: [first, second] };
}

describe("a Reset link", () => {
  test("checks out with whose Password it sets", async () => {
    const { app, admin, ola } = await withOla();
    const token = await makeResetLink(app, admin, ola);

    const res = await checkReset(app, token);

    expect(res.status).toBe(200);
    expect(ResetLinkCheckResponse.parse(await res.json())).toEqual({ email: NEW_EMAIL });
  });

  test("used, sets the Password, signs out every device and signs in this browser", async () => {
    const { app, admin, ola, devices } = await withOla();
    const token = await makeResetLink(app, admin, ola);

    const res = await useReset(app, token, "her brand new password");

    expect(res.status).toBe(204);
    for (const device of devices) expect((await get(app, "/api/me", device)).status).toBe(401);
    const here = await get(app, "/api/me", cookiesFrom(res));
    expect(MeResponse.parse(await here.json())).toEqual({ email: NEW_EMAIL, admin: false });
    expect((await signIn(app, { email: NEW_EMAIL, password: PASSWORD })).status).toBe(401);
    expect(
      (await signIn(app, { email: NEW_EMAIL, password: "her brand new password" })).status,
    ).toBe(200);
    // The Admin stays signed in.
    expect((await get(app, "/api/me", admin)).status).toBe(200);
  });

  test("works once", async () => {
    const { app, admin, ola } = await withOla();
    const token = await makeResetLink(app, admin, ola);
    await useReset(app, token);

    expect(await answer(await checkReset(app, token))).toEqual(DEAD);
    expect(await answer(await useReset(app, token, "yet another password"))).toEqual(DEAD);
    expect((await signIn(app, { email: NEW_EMAIL, password: NEW_PASSWORD })).status).toBe(200);
  });

  test("answers as any dead link past 24 hours, cancelled, replaced or unknown", async () => {
    const { app, admin, ola } = await withOla();
    const replaced = await makeResetLink(app, admin, ola);
    const cancelled = await makeResetLink(app, admin, ola);
    await send(app, "DELETE", `/api/admin/users/${ola}/reset-link`, undefined, admin);
    const expired = await makeResetLink(app, admin, ola);

    setSystemTime(new Date(Date.now() + DAY_MS + 1));
    for (const token of [replaced, cancelled, expired, "unknown-token"]) {
      expect(await answer(await checkReset(app, token))).toEqual(DEAD);
      expect(await answer(await useReset(app, token))).toEqual(DEAD);
    }
    expect((await signIn(app, { email: NEW_EMAIL, password: PASSWORD })).status).toBe(200);
  });

  test("refuses a Password of the wrong length and stays usable", async () => {
    const { app, admin, ola } = await withOla();
    const token = await makeResetLink(app, admin, ola);

    expect((await useReset(app, token, "short")).status).toBe(400);
    expect((await checkReset(app, token)).status).toBe(200);
  });
});

describe("a token that can't be a link's", () => {
  test.each([
    ["far too long", "x".repeat(10_000)],
    ["one character too long", "A".repeat(44)],
    ["with characters a token never has", "!".repeat(43)],
    ["empty", ""],
  ])("%s, answers as any dead link on check, accept and use", async (_, token) => {
    const { app } = await setUpApp();

    expect(await answer(await checkInvite(app, token))).toEqual(DEAD);
    expect(await answer(await accept(app, token))).toEqual(DEAD);
    expect(await answer(await checkReset(app, token))).toEqual(DEAD);
    expect(await answer(await useReset(app, token))).toEqual(DEAD);
  });

  test("still counts against the limit", async () => {
    const { app } = await setUpApp();
    const ip = freshIp();
    const long = "x".repeat(500);

    for (let n = 0; n < 5; n++) expect((await checkInvite(app, long, ip)).status).toBe(410);

    expect((await checkInvite(app, long, ip)).status).toBe(429);
  });
});

describe("the links' rate limit", () => {
  test("is sign-in's, 5 a minute per client IP, shared by checking and using links, with Retry-After", async () => {
    const { app, admin } = await setUpApp();
    const token = await makeInvite(app, admin);
    const ip = freshIp();

    for (const res of [
      await checkInvite(app, token, ip),
      await checkReset(app, "x", ip),
      await accept(app, "x", NEW_EMAIL, ip),
      await useReset(app, "x", NEW_PASSWORD, ip),
      await checkInvite(app, token, ip),
    ]) {
      expect(res.status).not.toBe(429);
    }
    const limited = await accept(app, token, NEW_EMAIL, ip);

    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    // Another client isn't held up, and the Invite wasn't used.
    expect((await checkInvite(app, token)).status).toBe(204);
  });
});
