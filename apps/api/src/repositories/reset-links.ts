import { RESET_LINK_LIFETIME_MS } from "@banki/shared";
import { and, eq, gt, lte } from "drizzle-orm";
import { hashLinkToken, newLinkToken } from "../auth/link-token";
import type { Queryable } from "../db/database";
import { reset_link, user } from "../db/schema";
import { createUserRepository } from "./user";

export type ResetLinkRepository = ReturnType<typeof createResetLinkRepository>;

/** The pending Reset link whose token is `token`, if it is still usable at `now`. */
const usable = (token: string, now: Date) =>
  and(eq(reset_link.tokenHash, hashLinkToken(token)), gt(reset_link.expiresAt, now));

/**
 * The Reset links (CONTEXT.md: Reset link; ADR-0037), at most one per User.
 * Only a token's hash is kept: the token itself is answered once, by `create`.
 * A used or cancelled one's row goes at once, and an expired one with `sweep`.
 */
export function createResetLinkRepository(db: Queryable) {
  return {
    /**
     * Makes a Reset link for the User `userId`, working for 24 hours, in place
     * of any they had; answers its token, shown only now, or "not_found".
     */
    create(userId: string, now = new Date()): { token: string; expiresAt: Date } | "not_found" {
      const { token, hash } = newLinkToken();
      const expiresAt = new Date(now.getTime() + RESET_LINK_LIFETIME_MS);
      return db.transaction(
        (tx) => {
          if (
            tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).get() === undefined
          ) {
            return "not_found";
          }
          tx.insert(reset_link)
            .values({ userId, tokenHash: hash, createdAt: now, expiresAt })
            .onConflictDoUpdate({
              target: reset_link.userId,
              set: { tokenHash: hash, createdAt: now, expiresAt },
            })
            .run();
          return { token, expiresAt };
        },
        { behavior: "immediate" },
      );
    },

    /** Cancels the User's pending Reset link: its row goes. */
    cancel(userId: string, now = new Date()): "cancelled" | "not_found" {
      const deleted = db
        .delete(reset_link)
        .where(and(eq(reset_link.userId, userId), gt(reset_link.expiresAt, now)))
        .returning({ userId: reset_link.userId })
        .all();
      return deleted.length === 0 ? "not_found" : "cancelled";
    },

    /** The User whose Password the Reset link `token` sets, if it is usable at `now`. */
    userOf(token: string, now = new Date()): { id: string; email: string } | undefined {
      return db
        .select({ id: user.id, email: user.email })
        .from(reset_link)
        .innerJoin(user, eq(user.id, reset_link.userId))
        .where(usable(token, now))
        .get();
    },

    /**
     * Uses the Reset link `token`: sets its User's Password, signs them out
     * everywhere and uses up the link, all in one immediate transaction.
     * Answers whose Password it set, or "dead_link".
     */
    use(
      token: string,
      passwordHash: string,
      now = new Date(),
    ): { id: string; email: string } | "dead_link" {
      return db.transaction(
        (tx) => {
          const found = tx
            .select({ id: user.id, email: user.email })
            .from(reset_link)
            .innerJoin(user, eq(user.id, reset_link.userId))
            .where(usable(token, now))
            .get();
          if (found === undefined) return "dead_link";
          tx.delete(reset_link).where(eq(reset_link.userId, found.id)).run();
          createUserRepository(tx).setPasswordAndSignOutEverywhere(found.id, passwordHash, now);
          return found;
        },
        { behavior: "immediate" },
      );
    },

    /** Deletes every Reset link expired at `now`; answers how many. */
    sweep(now = new Date()): number {
      return db
        .delete(reset_link)
        .where(lte(reset_link.expiresAt, now))
        .returning({ userId: reset_link.userId })
        .all().length;
    },
  };
}
