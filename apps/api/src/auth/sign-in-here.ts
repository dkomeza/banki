import type { Logger } from "@logtape/logtape";
import type { Context } from "hono";
import type { Auth } from "./auth";

/**
 * Signs this browser in as the User `email` with `password`, the usual way,
 * so it gets the same cookie a sign-in would: Setup, an accepted Invite and a
 * used Reset link all end with it. The User is there either way, so a failure
 * is logged to `logger`, as "`after` is done, but…", and they just sign in
 * next. Says whether it worked.
 */
export async function signInHere(
  c: Context,
  auth: Auth,
  { email, password }: { email: string; password: string },
  { after, logger }: { after: string; logger: Logger },
): Promise<boolean> {
  try {
    const { headers } = await auth.api.signInEmail({
      body: { email, password },
      headers: c.req.raw.headers,
      returnHeaders: true,
    });
    for (const cookie of headers.getSetCookie()) {
      c.header("set-cookie", cookie, { append: true });
    }
    return true;
  } catch (error) {
    logger.error(`${after} is done, but signing in after it failed`, { error });
    return false;
  }
}
