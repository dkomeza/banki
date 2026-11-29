import {
  AcceptInviteRequest,
  CheckLinkRequest,
  DEAD_LINK_MESSAGE,
  type ResetLinkCheckResponse,
  UseResetLinkRequest,
} from "@banki/shared";
import { getLogger } from "@logtape/logtape";
import { generateId } from "better-auth";
import { hashPassword } from "better-auth/crypto";
import { type Context, Hono } from "hono";
import { validator } from "hono/validator";
import { z } from "zod";
import type { Auth } from "../auth/auth";
import { isLinkToken } from "../auth/link-token";
import { signInHere } from "../auth/sign-in-here";
import { clientIp } from "../http/client-ip";
import { apiError } from "../http/errors";
import { type RateLimiter, limitByClientIp } from "../http/rate-limit";
import type { InviteRepository } from "../repositories/invites";
import type { ResetLinkRepository } from "../repositories/reset-links";

const logger = getLogger(["banki", "auth"]);

// The public routes behind an Invite's and a Reset link's pages (ADR-0037).
// Each takes the token in its body, never its path, so it stays out of the
// request log. A used, expired, cancelled and unknown link all answer the
// same 410 `dead_link`, and every request counts against `limiter`, which is
// as strict as sign-in's.

/** What a used, expired, cancelled or unknown link answers. */
const deadLink = (c: Context) => {
  logger.warning("Dead link from {ip}", { ip: clientIp(c) ?? "unknown" });
  return c.json(apiError("dead_link", DEAD_LINK_MESSAGE), 410);
};

/** The part of a link request every body has, to look at its token before anything else. */
const HasToken = z.object({ token: z.string() });

/**
 * A JSON body parsed by `schema`. A token that can't be a real one, too long
 * or malformed, answers as any dead link does; anything else wrong is a 400,
 * `invalid_email` for its Email, else `invalid_request`.
 */
const body = <T extends z.ZodType>(schema: T) =>
  validator("json", (value, c): z.infer<T> | Response => {
    const token = HasToken.safeParse(value);
    if (token.success && !isLinkToken(token.data.token)) return deadLink(c);
    const parsed = schema.safeParse(value);
    if (parsed.success) return parsed.data;
    return parsed.error.issues.some((issue) => issue.path[0] === "email")
      ? c.json(apiError("invalid_email", "Expected an email address"), 400)
      : c.json(apiError("invalid_request", "Invalid request"), 400);
  });

/**
 * `POST /check` says whether an Invite still works (204), for its page to
 * show the form. `POST /accept` creates the invitee's User with the Email and
 * Password they picked, uses up the Invite, and signs them in.
 */
export function inviteRoutes({
  auth,
  invites,
  limiter,
}: {
  auth: Auth;
  invites: InviteRepository;
  limiter: RateLimiter;
}) {
  return new Hono()
    .post("/check", limitByClientIp(limiter, "Invite check"), body(CheckLinkRequest), (c) =>
      invites.isUsable(c.req.valid("json").token) ? c.body(null, 204) : deadLink(c),
    )
    .post(
      "/accept",
      limitByClientIp(limiter, "Invite accept"),
      body(AcceptInviteRequest),
      async (c) => {
        const { token, email, password } = c.req.valid("json");
        const outcome = invites.accept(token, {
          userId: generateId(),
          accountId: generateId(),
          email,
          passwordHash: await hashPassword(password),
        });
        if (outcome === "dead_link") return deadLink(c);
        if (outcome === "email_taken") {
          return c.json(apiError("email_taken", "That Email belongs to someone else"), 409);
        }
        logger.info("Invite accepted");
        await signInHere(c, auth, { email, password }, { after: "Accepting an Invite", logger });
        return c.body(null, 204);
      },
    );
}

/**
 * `POST /check` answers whose Password a Reset link sets, while it works.
 * `POST /use` sets the new Password, signs that User out everywhere, uses up
 * the link, and signs them in on this browser.
 */
export function resetLinkRoutes({
  auth,
  resetLinks,
  limiter,
}: {
  auth: Auth;
  resetLinks: ResetLinkRepository;
  limiter: RateLimiter;
}) {
  return new Hono()
    .post("/check", limitByClientIp(limiter, "Reset link check"), body(CheckLinkRequest), (c) => {
      const found = resetLinks.userOf(c.req.valid("json").token);
      if (found === undefined) return deadLink(c);
      return c.json({ email: found.email } satisfies ResetLinkCheckResponse, 200);
    })
    .post(
      "/use",
      limitByClientIp(limiter, "Reset link use"),
      body(UseResetLinkRequest),
      async (c) => {
        const { token, password } = c.req.valid("json");
        const used = resetLinks.use(token, await hashPassword(password));
        if (used === "dead_link") return deadLink(c);
        logger.info("Reset link used");
        await signInHere(
          c,
          auth,
          { email: used.email, password },
          { after: "Using a Reset link", logger },
        );
        return c.body(null, 204);
      },
    );
}
