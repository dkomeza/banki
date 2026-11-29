import { sql } from "drizzle-orm";
import type { Queryable } from "../db/database";

/** The ID `insertOtherUser` gives another User unless told otherwise. */
export const OTHER_USER_ID = "other";

/**
 * Inserts another User, straight into the database, beside the one Setup
 * made, with no Password, so they never sign in: quicker than an Invite.
 * Answers their ID.
 */
export function insertOtherUser(db: Queryable, id = OTHER_USER_ID): string {
  db.run(
    sql`INSERT INTO user (id, name, email, email_verified, created_at, updated_at) VALUES (${id}, 'Other', ${`${id}@example.com`}, 1, 0, 0)`,
  );
  return id;
}
