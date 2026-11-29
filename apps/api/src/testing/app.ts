import { ApiError, CreateInviteResponse } from "@banki/shared";
import { afterEach, beforeEach, setSystemTime } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { createApp } from "../app";
import type { Config } from "../config";
import { openDatabase } from "../db/database";
import type { Wait } from "../grader/grade";
import type { OpenRouterFetch } from "../openrouter/check-api-key";
import type { Optimizer } from "../scheduling/tuning";

export const ORIGIN = "http://localhost:5173";
export const EMAIL = "user@example.com";
export const PASSWORD = "correct horse battery staple";

/** What a test may stub when it boots an app. */
export type TestDeps = {
  openRouterFetch?: OpenRouterFetch;
  graderWait?: Wait;
  tuningOptimizer?: Optimizer;
};

/**
 * Boots an app on the data directory `dataDir`, which the caller removes.
 * OpenRouter is stubbed: unless `openRouterFetch` says otherwise, it can't be
 * reached, so no test calls the real service. The Grader's retries wait
 * `graderWait`, by default not at all. Tuning fits with `tuningOptimizer`, by
 * default FSRS's own.
 */
export function createTestApp(
  dataDir: string,
  overrides: Partial<Config> = {},
  {
    openRouterFetch = unreachableOpenRouter,
    graderWait = async () => {},
    tuningOptimizer,
  }: TestDeps = {},
) {
  return createApp(
    {
      dataDir,
      port: 3000,
      logFormat: "json",
      logLevel: "info",
      origin: ORIGIN,
      authSecret: undefined,
      encryptionKey: undefined,
      commit: "dev",
      release: false,
      ...overrides,
    },
    { openRouterFetch, graderWait, tuningOptimizer },
  );
}

/**
 * Boots apps against data directories inside a per-test temp dir, closing
 * them and removing the dir after each test.
 */
export function bootApps() {
  let tempDir: string;
  const opened: Array<{ close: () => void }> = [];

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "banki-api-"));
  });

  afterEach(() => {
    for (const booted of opened.splice(0)) booted.close();
    rmSync(tempDir, { recursive: true, force: true });
  });

  return {
    dataDir: () => join(tempDir, "data"),
    /** Boots an app on this test's data directory, as `createTestApp` does. */
    boot: (overrides: Partial<Config> = {}, deps: TestDeps = {}) => {
      const booted = createTestApp(join(tempDir, "data"), overrides, deps);
      opened.push(booted);
      return booted;
    },
  };
}

/**
 * Freezes the clock a millisecond past what it reads, so what is written next
 * is strictly later than what came before. Cards written in one millisecond
 * tie on when they were written, and a tie goes by their random IDs, so a test
 * that writes several through the API in a row, and counts on their order,
 * steps the clock before each. The test resets it with `setSystemTime()`.
 */
export const nextMillisecond = () => setSystemTime(new Date(Date.now() + 1));

/** OpenRouter as a test sees it by default: never reachable. */
export const unreachableOpenRouter: OpenRouterFetch = async () => {
  throw new TypeError("Tests never reach the real OpenRouter");
};

export type App = ReturnType<typeof createApp>["app"];

// better-auth keeps its rate-limit counters in one module-level map for the
// whole test run, so every test gets an IP of its own.
let nextIp = 0;
export const freshIp = () => {
  nextIp += 1;
  return `198.51.${Math.floor(nextIp / 250)}.${(nextIp % 250) + 1}`;
};

/** The `name=value` part of each cookie a response sets, joined for a Cookie header. */
export const cookiesFrom = (res: Response) =>
  res.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

export const post = (
  app: App,
  path: string,
  body: unknown,
  { ip = freshIp(), headers = {} }: { ip?: string; headers?: Record<string, string> } = {},
) =>
  app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip, ...headers },
    body: JSON.stringify(body),
  });

export const get = (app: App, path: string, cookie?: string) =>
  app.request(path, { headers: cookie === undefined ? {} : { cookie } });

/** Does Setup with the default Email and Password and returns the signed-in cookie. */
export async function setUp(
  { app, setupToken }: { app: App; setupToken: { value: string } | undefined },
  { email = EMAIL, password = PASSWORD } = {},
) {
  if (setupToken === undefined) throw new Error("This app has no Setup token");
  const res = await post(app, "/api/setup", { token: setupToken.value, email, password });
  if (res.status !== 204) throw new Error(`Setup answered ${res.status}: ${await res.text()}`);
  return cookiesFrom(res);
}

/**
 * Makes an Invite as the Admin signed in with `adminCookie` and accepts it
 * with `email` and `password`; answers the new User's signed-in cookie.
 */
export async function invite(
  app: App,
  adminCookie: string,
  { email, password = PASSWORD }: { email: string; password?: string },
) {
  const made = await send(app, "POST", "/api/admin/invites", {}, adminCookie);
  if (made.status !== 201) throw new Error(`Making an Invite answered ${made.status}`);
  const { url } = CreateInviteResponse.parse(await made.json());
  const token = url.slice(url.lastIndexOf("/") + 1);
  const res = await post(app, "/api/invites/accept", { token, email, password });
  if (res.status !== 204) throw new Error(`Accepting answered ${res.status}: ${await res.text()}`);
  return cookiesFrom(res);
}

export const signIn = (
  app: App,
  { email = EMAIL, password = PASSWORD, ip = freshIp(), headers = {} } = {},
) => post(app, "/api/auth/sign-in/email", { email, password }, { ip, headers });

/** Sends a JSON request from the web app's origin, signed in when given a cookie. */
export const send = (app: App, method: string, path: string, body: unknown, cookie?: string) =>
  app.request(path, {
    method,
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
      ...(cookie === undefined ? {} : { cookie }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

/** The `code` of an error response. */
export const codeOf = async (res: Response) => ApiError.parse(await res.json()).error.code;

/**
 * Puts `n` live Cards straight into the Deck `deckId` of the app booted on
 * `dataDir`, its owner's, Fronts `filled 0` on: quicker than `n` requests, to
 * bring a Deck to its limit (ADR-0034).
 */
export function fillDeck(dataDir: string, deckId: string, n: number) {
  const opened = openDatabase(dataDir);
  try {
    opened.db.run(sql`
      WITH RECURSIVE seq(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM seq WHERE i + 1 < ${n})
      INSERT INTO card (id, user_id, deck_id, front, back, created_at, updated_at)
      SELECT 'filled-' || deck.id || '-' || i, deck.user_id, deck.id, 'filled ' || i, 'b', 0, 0
      FROM seq, deck WHERE deck.id = ${deckId}`);
  } finally {
    opened.close();
  }
}
