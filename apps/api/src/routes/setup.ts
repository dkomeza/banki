import { SetupRequest, type SetupStatus } from "@banki/shared";
import { getLogger } from "@logtape/logtape";
import { Hono } from "hono";
import { validator } from "hono/validator";
import type { Auth } from "../auth/auth";
import { setUpUser } from "../auth/set-up-user";
import { signInHere } from "../auth/sign-in-here";
import type { SetupToken } from "../auth/setup-token";
import { clientIp } from "../http/client-ip";
import { apiError } from "../http/errors";
import { type RateLimiter, limitByClientIp } from "../http/rate-limit";
import type { UserRepository } from "../repositories/user";

const logger = getLogger(["banki", "setup"]);

const alreadySetUp = apiError("already_set_up", "Banki is already set up. Sign in instead.");

/**
 * `GET /` says whether Setup is done. `POST /` does Setup: it checks the
 * Setup token, creates the User, the Admin, with their Email and Password, and
 * signs them in. `setupToken` is undefined when the User already existed at startup.
 */
export function setupRoutes({
  auth,
  users,
  setupToken,
  limiter,
}: {
  auth: Auth;
  users: UserRepository;
  setupToken: SetupToken | undefined;
  limiter: RateLimiter;
}) {
  return new Hono()
    .get("/", (c) => c.json({ setUp: users.exists() } satisfies SetupStatus, 200))
    .post(
      "/",
      limitByClientIp(limiter, "Setup"),
      validator("json", (value, c) => {
        const parsed = SetupRequest.safeParse(value);
        if (!parsed.success) {
          return c.json(apiError("invalid_request", "Invalid email, password or token"), 400);
        }
        return parsed.data;
      }),
      async (c) => {
        if (users.exists()) return c.json(alreadySetUp, 409);

        const { token, email, password } = c.req.valid("json");
        if (setupToken === undefined || !setupToken.matches(token)) {
          logger.warning("Wrong Setup token from {ip}", { ip: clientIp(c) ?? "unknown" });
          return c.json(apiError("invalid_setup_token", "The Setup token is wrong"), 403);
        }

        if ((await setUpUser(users, { email, password })) === "already_set_up")
          return c.json(alreadySetUp, 409);
        setupToken.discard();
        logger.info("Setup done");

        // Setup is done either way: if signing in fails, the User just signs in next.
        await signInHere(c, auth, { email, password }, { after: "Setup", logger });
        return c.body(null, 204);
      },
    );
}
