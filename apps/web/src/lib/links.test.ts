import { describe, expect, test, vi } from "vitest";
import { createApiClient } from "./api";
import {
  acceptInvite,
  checkInvite,
  checkResetLink,
  linkFailureMessage,
  submitResetLink,
} from "./links";

/** A client answering every request with `res()`. */
const answering = (res: () => Response) => createApiClient(vi.fn(async () => res()));

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

const limited = () =>
  json(429, { error: { code: "rate_limited", message: "x" } }, { "retry-after": "42" });
const taken = () => json(409, { error: { code: "email_taken", message: "x" } });
const invalid = () => json(400, { error: { code: "invalid_email", message: "x" } });

const DEAD = () => json(410, { error: { code: "dead_link", message: "gone" } });

describe("checking a link", () => {
  test("an Invite that works, and one that doesn't", async () => {
    expect(
      await checkInvite(
        "t",
        answering(() => new Response(null, { status: 204 })),
      ),
    ).toEqual({
      ok: true,
    });
    expect(await checkInvite("t", answering(DEAD))).toEqual({ ok: false, reason: "dead_link" });
  });

  test("a Reset link answers whose Password it sets", async () => {
    expect(
      await checkResetLink(
        "t",
        answering(() => json(200, { email: "ola@example.com" })),
      ),
    ).toEqual({ ok: true, email: "ola@example.com" });
    expect(await checkResetLink("t", answering(DEAD))).toEqual({
      ok: false,
      reason: "dead_link",
    });
  });

  test("keeps the wait a rate limit asks for", async () => {
    const outcome = await checkInvite("t", answering(limited));

    expect(outcome).toEqual({ ok: false, reason: "rate_limited", retryAfterSeconds: 42 });
    if (!outcome.ok)
      expect(linkFailureMessage(outcome)).toBe("Too many attempts. Try again in 42 seconds.");
  });

  test("can't reach Banki when the request throws", async () => {
    const client = createApiClient(
      vi.fn(async (): Promise<Response> => {
        throw new TypeError("offline");
      }),
    );

    expect(await checkInvite("t", client)).toEqual({ ok: false, reason: "network" });
  });
});

describe("accepting an Invite", () => {
  const body = { token: "t", email: "ola@example.com", password: "password" };

  test("tells an Email in use from one that isn't one, and from a dead link", async () => {
    expect(await acceptInvite(body, answering(taken))).toEqual({
      ok: false,
      reason: "email_taken",
    });
    expect(await acceptInvite(body, answering(invalid))).toEqual({
      ok: false,
      reason: "invalid_email",
    });
    expect(await acceptInvite(body, answering(DEAD))).toEqual({ ok: false, reason: "dead_link" });
    expect(
      await acceptInvite(
        body,
        answering(() => new Response(null, { status: 204 })),
      ),
    ).toEqual({
      ok: true,
    });
  });
});

describe("using a Reset link", () => {
  test("goes through, or says the link is dead", async () => {
    const body = { token: "t", password: "password" };

    expect(
      await submitResetLink(
        body,
        answering(() => new Response(null, { status: 204 })),
      ),
    ).toEqual({
      ok: true,
    });
    expect(await submitResetLink(body, answering(DEAD))).toEqual({
      ok: false,
      reason: "dead_link",
    });
  });
});
