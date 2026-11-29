import {
  type AdminOverview,
  CreateInviteRequest,
  type CreateInviteResponse,
  type PendingInvite,
  type ResetLinkResponse,
} from "@banki/shared";
import { getLogger } from "@logtape/logtape";
import { Hono } from "hono";
import { validator } from "hono/validator";
import type { Config } from "../config";
import { apiError, notFound } from "../http/errors";
import type { SignedInEnv } from "../http/require-signed-in";
import type { InviteRepository, ListedInvite } from "../repositories/invites";
import type { ResetLinkRepository } from "../repositories/reset-links";
import { type UserRepository, deleteLeftFiles } from "../repositories/user";

const logger = getLogger(["banki", "admin"]);

/** What the Admin gets for trying something on themself they can't. */
const ownUser = (message: string) => apiError("own_user", message);

const pendingInvite = ({ id, note, createdAt, expiresAt }: ListedInvite): PendingInvite => ({
  id,
  note,
  createdAt: createdAt.toISOString(),
  expiresAt: expiresAt.toISOString(),
});

/**
 * The Admin screen's routes (ADR-0037), mounted at `/api/admin`. Every one
 * answers anyone but the Admin exactly as an unknown path does, a JSON 404.
 *
 * `GET /` lists the Users and the pending Invites. `POST /invites` makes an
 * Invite and answers its link, shown only then; `DELETE /invites/:id` cancels
 * it. `POST /users/:id/reset-link` makes a Reset link for another User in
 * place of any they had, and `DELETE` cancels it. `DELETE /users/:id` removes
 * another User and everything they own, files included. The Admin can't make
 * a Reset link for themself or remove themself.
 */
export function adminRoutes({
  users,
  invites,
  resetLinks,
  config,
  dirs,
}: {
  users: UserRepository;
  invites: InviteRepository;
  resetLinks: ResetLinkRepository;
  config: Pick<Config, "origin">;
  /** Where a removed User's Images and staged Imports are. */
  dirs: { uploadsDir: string; importsDir: string };
}) {
  const linkTo = (path: string, token: string) => `${config.origin}/${path}/${token}`;

  return new Hono<SignedInEnv>()
    .use("*", async (c, next) => (users.roleOf(c.var.user.id) === "admin" ? next() : notFound(c)))
    .get("/", (c) => {
      const now = new Date();
      const overview: AdminOverview = {
        users: users.list(now).map((user) => ({
          id: user.id,
          email: user.email,
          joinedAt: user.joinedAt.toISOString(),
          admin: user.role === "admin",
          resetLinkExpiresAt: user.resetLinkExpiresAt?.toISOString() ?? null,
        })),
        invites: invites.listPending(now).map(pendingInvite),
      };
      return c.json(overview, 200);
    })
    .post(
      "/invites",
      validator("json", (value, c) => {
        const parsed = CreateInviteRequest.safeParse(value);
        if (!parsed.success) {
          return c.json(apiError("invalid_request", "Invalid request"), 400);
        }
        return parsed.data;
      }),
      (c) => {
        const { token, ...made } = invites.create(c.req.valid("json").note ?? null);
        logger.info("Invite made");
        return c.json(
          {
            invite: pendingInvite(made),
            url: linkTo("invite", token),
          } satisfies CreateInviteResponse,
          201,
        );
      },
    )
    .delete("/invites/:id", (c) => {
      if (invites.cancel(c.req.param("id")) === "not_found") return notFound(c);
      logger.info("Invite cancelled");
      return c.body(null, 204);
    })
    .post("/users/:id/reset-link", (c) => {
      const userId = c.req.param("id");
      if (userId === c.var.user.id) {
        return c.json(ownUser("Change your own Password in Settings"), 409);
      }
      const made = resetLinks.create(userId);
      if (made === "not_found") return notFound(c);
      logger.info("Reset link made");
      return c.json(
        {
          url: linkTo("reset-password", made.token),
          expiresAt: made.expiresAt.toISOString(),
        } satisfies ResetLinkResponse,
        201,
      );
    })
    .delete("/users/:id/reset-link", (c) => {
      if (resetLinks.cancel(c.req.param("id")) === "not_found") return notFound(c);
      logger.info("Reset link cancelled");
      return c.body(null, 204);
    })
    .delete("/users/:id", (c) => {
      const userId = c.req.param("id");
      if (userId === c.var.user.id) return c.json(ownUser("You can't remove yourself"), 409);
      const left = users.remove(userId);
      if (left === "not_found") return notFound(c);
      // Committed: a file left behind now goes with the hourly sweeps.
      try {
        deleteLeftFiles(left, dirs);
      } catch (error) {
        logger.error("A removed User's files couldn't all be deleted", { error });
      }
      logger.info("User removed");
      return c.body(null, 204);
    });
}
