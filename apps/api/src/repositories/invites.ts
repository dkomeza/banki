import { randomUUID } from "node:crypto";
import { INVITE_LIFETIME_MS } from "@banki/shared";
import { and, desc, eq, gt, lte, sql } from "drizzle-orm";
import { hashLinkToken, newLinkToken } from "../auth/link-token";
import type { Queryable } from "../db/database";
import { invite } from "../db/schema";
import { emailTaken, insertUser, type NewUser } from "./user";

export type InviteRepository = ReturnType<typeof createInviteRepository>;

/** A pending Invite, as the Admin screen lists it. */
export type ListedInvite = { id: string; note: string | null; createdAt: Date; expiresAt: Date };

/** The pending Invite whose token is `token`, if it is still usable at `now`. */
const usable = (token: string, now: Date) =>
  and(eq(invite.tokenHash, hashLinkToken(token)), gt(invite.expiresAt, now));

/**
 * The Invites (CONTEXT.md: Invite; ADR-0037). Only a token's hash is kept: the
 * token itself is answered once, by `create`. A used or cancelled Invite's row
 * goes at once, and an expired one with `sweep`; until the sweep, an expired
 * one answers as any dead link does.
 */
export function createInviteRepository(db: Queryable) {
  return {
    /** Makes an Invite, working for 7 days; answers it with its token, shown only now. */
    create(
      note: string | null,
      {
        id = randomUUID(),
        now = new Date(),
        token: given,
      }: { id?: string; now?: Date; token?: string } = {},
    ): ListedInvite & { token: string } {
      const { token, hash } =
        given === undefined ? newLinkToken() : { token: given, hash: hashLinkToken(given) };
      const row = {
        id,
        tokenHash: hash,
        note,
        createdAt: now,
        expiresAt: new Date(now.getTime() + INVITE_LIFETIME_MS),
      };
      db.insert(invite).values(row).run();
      return { id, note, createdAt: row.createdAt, expiresAt: row.expiresAt, token };
    },

    /** The Invites that still work at `now`, newest first. */
    listPending(now = new Date()): ListedInvite[] {
      return (
        db
          .select({
            id: invite.id,
            note: invite.note,
            createdAt: invite.createdAt,
            expiresAt: invite.expiresAt,
          })
          .from(invite)
          .where(gt(invite.expiresAt, now))
          // The last made goes first among those made at the same moment.
          .orderBy(desc(invite.createdAt), sql`rowid DESC`)
          .all()
      );
    },

    /** Cancels a pending Invite: its row goes. */
    cancel(id: string, now = new Date()): "cancelled" | "not_found" {
      const deleted = db
        .delete(invite)
        .where(and(eq(invite.id, id), gt(invite.expiresAt, now)))
        .returning({ id: invite.id })
        .all();
      return deleted.length === 0 ? "not_found" : "cancelled";
    },

    /** Whether `token` is a pending Invite's at `now`. */
    isUsable(token: string, now = new Date()): boolean {
      return (
        db.select({ id: invite.id }).from(invite).where(usable(token, now)).get() !== undefined
      );
    },

    /**
     * Accepts the Invite `token`: creates the User and uses up the Invite in
     * one immediate transaction, so of two accepting at once only one gets
     * past the check. An Email already taken leaves the Invite usable.
     */
    accept(token: string, newUser: NewUser): "created" | "dead_link" | "email_taken" {
      const now = newUser.now ?? new Date();
      return db.transaction(
        (tx) => {
          const pending = tx.select({ id: invite.id }).from(invite).where(usable(token, now)).get();
          if (pending === undefined) return "dead_link";
          if (emailTaken(tx, newUser.email)) return "email_taken";
          insertUser(tx, { ...newUser, now }, "user");
          tx.delete(invite).where(eq(invite.id, pending.id)).run();
          return "created";
        },
        { behavior: "immediate" },
      );
    },

    /** Deletes every Invite expired at `now`; answers how many. */
    sweep(now = new Date()): number {
      return db.delete(invite).where(lte(invite.expiresAt, now)).returning({ id: invite.id }).all()
        .length;
    },
  };
}
