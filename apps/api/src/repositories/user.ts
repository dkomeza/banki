import { rmSync } from "node:fs";
import { join } from "node:path";
import { IMAGE_FORMATS } from "@banki/shared";
import { and, asc, count, desc, eq, gt, ne } from "drizzle-orm";
import type { Queryable } from "../db/database";
import { auth_account, auth_session, card_import, image, reset_link, user } from "../db/schema";

/**
 * better-auth requires a `name` on every User. Banki never asks for one or
 * shows it, so the User gets this fixed placeholder.
 */
export const USER_NAME_PLACEHOLDER = "Banki User";

/** better-auth's provider id for an Email-and-Password account. */
const CREDENTIAL_PROVIDER = "credential";

export type UserRepository = ReturnType<typeof createUserRepository>;

const credentialAccountOf = (userId: string) =>
  and(
    eq(auth_account.userId, userId),
    eq(auth_account.providerId, CREDENTIAL_PROVIDER),
    eq(auth_account.accountId, userId),
  );

/** A User's role: the Admin, who did Setup, or a User like any other (ADR-0037). */
export type Role = (typeof user.role.enumValues)[number];

/** A new User's row and credential account, as Setup and an accepted Invite make them. */
export type NewUser = {
  userId: string;
  accountId: string;
  email: string;
  passwordHash: string;
  now?: Date;
};

/**
 * Inserts a User and their credential account through `tx`, which the caller
 * runs in a transaction. The ids and the hash are better-auth's defaults, the
 * ones its own sign-in reads.
 */
export function insertUser(
  tx: Queryable,
  { userId, accountId, email, passwordHash, now = new Date() }: NewUser,
  role: Role,
) {
  tx.insert(user)
    .values({
      id: userId,
      name: USER_NAME_PLACEHOLDER,
      email,
      // Banki never sends mail, so there is nothing to verify (ADR-0006).
      emailVerified: true,
      role,
      createdAt: now,
      updatedAt: now,
    })
    .run();
  tx.insert(auth_account)
    .values({
      id: accountId,
      // better-auth links a credential account to the User through its own id.
      accountId: userId,
      providerId: CREDENTIAL_PROVIDER,
      userId,
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    })
    .run();
}

/** Whether a User other than `exceptUserId` signs in with `email`. */
export const emailTaken = (db: Queryable, email: string, exceptUserId?: string) =>
  db
    .select({ id: user.id })
    .from(user)
    .where(
      exceptUserId === undefined
        ? eq(user.email, email)
        : and(eq(user.email, email), ne(user.id, exceptUserId)),
    )
    .get() !== undefined;

/** A User, as the Admin screen lists them. */
export type ListedUser = {
  id: string;
  email: string;
  joinedAt: Date;
  role: Role;
  /** Their pending Reset link's expiry, if they have one that hasn't expired. */
  resetLinkExpiresAt: Date | undefined;
};

/** The files a removed User left behind: their Images' file names and their staged Imports' folders. */
export type LeftFiles = {
  images: { id: string; format: (typeof image.format.enumValues)[number] }[];
  imports: string[];
};

/**
 * Deletes what a removed User left in `uploadsDir` (their Images' files) and
 * `importsDir` (their staged Imports' folders). Whatever stays behind, the
 * hourly sweeps find with no row and delete.
 */
export function deleteLeftFiles(
  { images, imports }: LeftFiles,
  { uploadsDir, importsDir }: { uploadsDir: string; importsDir: string },
) {
  for (const { id, format } of images) {
    rmSync(join(uploadsDir, `${id}.${IMAGE_FORMATS[format].extension}`), { force: true });
  }
  for (const id of imports) rmSync(join(importsDir, id), { recursive: true, force: true });
}

export function createUserRepository(db: Queryable) {
  return {
    /** Whether Setup is done: Setup creates the first User. */
    exists(): boolean {
      return db.select({ id: user.id }).from(user).limit(1).get() !== undefined;
    },

    /** The Admin, if Setup is done. */
    findAdmin(): { id: string; email: string } | undefined {
      return db
        .select({ id: user.id, email: user.email })
        .from(user)
        .where(eq(user.role, "admin"))
        .orderBy(asc(user.createdAt))
        .limit(1)
        .get();
    },

    /** The User who signs in with `email`, expected already parsed by the shared `Email` schema. */
    findByEmail(email: string): { id: string; email: string } | undefined {
      return db
        .select({ id: user.id, email: user.email })
        .from(user)
        .where(eq(user.email, email))
        .get();
    },

    /** How many Users there are. */
    count(): number {
      return db.select({ n: count() }).from(user).get()?.n ?? 0;
    },

    /** The User's role, or undefined when there is no such User. */
    roleOf(userId: string): Role | undefined {
      return db.select({ role: user.role }).from(user).where(eq(user.id, userId)).get()?.role;
    },

    /**
     * Every User, the Admin first, then by when they joined, with their
     * pending Reset link's expiry: nothing of their data.
     */
    list(now = new Date()): ListedUser[] {
      return db
        .select({
          id: user.id,
          email: user.email,
          joinedAt: user.createdAt,
          role: user.role,
          resetLinkExpiresAt: reset_link.expiresAt,
        })
        .from(user)
        .leftJoin(reset_link, and(eq(reset_link.userId, user.id), gt(reset_link.expiresAt, now)))
        .orderBy(desc(eq(user.role, "admin")), asc(user.createdAt), asc(user.email))
        .all()
        .map((row) => ({ ...row, resetLinkExpiresAt: row.resetLinkExpiresAt ?? undefined }));
    },

    /**
     * Deletes the User and every row of theirs, in one transaction: each
     * `user_id` cascades, their auth sessions among them, so they are signed
     * out everywhere. Answers the files they left, for the caller to delete
     * once it is committed, or "not_found".
     */
    remove(userId: string): LeftFiles | "not_found" {
      return db.transaction(
        (tx) => {
          const images = tx
            .select({ id: image.id, format: image.format })
            .from(image)
            .where(eq(image.userId, userId))
            .all();
          const imports = tx
            .select({ id: card_import.id })
            .from(card_import)
            .where(eq(card_import.userId, userId))
            .all()
            .map((row) => row.id);
          const deleted = tx
            .delete(user)
            .where(eq(user.id, userId))
            .returning({ id: user.id })
            .all();
          if (deleted.length === 0) return "not_found";
          return { images, imports };
        },
        { behavior: "immediate" },
      );
    },

    /**
     * Does Setup's write: creates the first User, the Admin, and their
     * credential account in one transaction, unless a User already exists. The
     * write lock is taken before the check, so two concurrent Setups (even from
     * different processes) create one User.
     */
    createWithPassword(newUser: NewUser): "created" | "already_set_up" {
      return db.transaction(
        (tx) => {
          if (tx.select({ id: user.id }).from(user).limit(1).get() !== undefined) {
            return "already_set_up";
          }
          insertUser(tx, newUser, "admin");
          return "created";
        },
        { behavior: "immediate" },
      );
    },

    /**
     * Sets the User's Password and signs out every device by deleting all of
     * their auth sessions, both or neither.
     */
    setPasswordAndSignOutEverywhere(userId: string, passwordHash: string, now = new Date()) {
      db.transaction(
        (tx) => {
          const updated = tx
            .update(auth_account)
            .set({ password: passwordHash, updatedAt: now })
            .where(credentialAccountOf(userId))
            .returning({ id: auth_account.id })
            .all();
          if (updated.length === 0) {
            throw new Error(`The User ${userId} has no credential account`);
          }
          tx.delete(auth_session).where(eq(auth_session.userId, userId)).run();
        },
        { behavior: "immediate" },
      );
    },

    /** The hash of the User's Password, if they have a credential account. */
    passwordHash(userId: string): string | undefined {
      return (
        db
          .select({ password: auth_account.password })
          .from(auth_account)
          .where(credentialAccountOf(userId))
          .get()?.password ?? undefined
      );
    },

    /**
     * Changes the User's Email, unless another User signs in with it. `email`
     * is expected already parsed by the shared `Email` schema. Auth sessions
     * are left alone, so every device stays signed in.
     */
    changeEmail(userId: string, email: string, now = new Date()): "changed" | "taken" {
      return db.transaction(
        (tx) => {
          if (emailTaken(tx, email, userId)) return "taken";
          tx.update(user).set({ email, updatedAt: now }).where(eq(user.id, userId)).run();
          return "changed";
        },
        { behavior: "immediate" },
      );
    },
  };
}
