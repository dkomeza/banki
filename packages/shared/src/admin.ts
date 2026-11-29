import { z } from "zod";
import { Email, Password } from "./auth";

// The Admin screen's API (`/api/admin`), and the public link pages' (ADR-0037).

/** How long an Invite works after it is made. */
export const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

/** How long a Reset link works after it is made. */
export const RESET_LINK_LIFETIME_MS = 24 * 60 * 60 * 1000;

/** The longest note an Invite may carry, once trimmed. */
export const INVITE_NOTE_MAX_LENGTH = 60;

/** What a used, expired, cancelled or unknown link answers, and its page shows. */
export const DEAD_LINK_MESSAGE = "This link doesn't work any more. Ask for a new one.";

/**
 * An Invite's note, which only the Admin sees: trimmed, and null when that
 * leaves nothing.
 */
export const InviteNote = z
  .string()
  .trim()
  .max(INVITE_NOTE_MAX_LENGTH, `Keep it to ${INVITE_NOTE_MAX_LENGTH} characters`)
  .transform((note) => (note === "" ? null : note));

/** The body of `POST /api/admin/invites`. */
export const CreateInviteRequest = z.object({ note: InviteNote.nullish() });
export type CreateInviteRequest = z.input<typeof CreateInviteRequest>;

/** A pending Invite, as the Admin screen lists it. Times are ISO 8601. */
export const PendingInvite = z.object({
  id: z.string(),
  note: z.string().nullable(),
  createdAt: z.string(),
  expiresAt: z.string(),
});
export type PendingInvite = z.infer<typeof PendingInvite>;

/**
 * A User, as the Admin screen lists them: nothing of their data. `resetLinkExpiresAt`
 * is their pending Reset link's expiry, or null.
 */
export const AdminUser = z.object({
  id: z.string(),
  email: z.string(),
  joinedAt: z.string(),
  admin: z.boolean(),
  resetLinkExpiresAt: z.string().nullable(),
});
export type AdminUser = z.infer<typeof AdminUser>;

/** The body of `GET /api/admin`: every User, the Admin first, then the oldest; and the pending Invites, newest first. */
export const AdminOverview = z.object({
  users: z.array(AdminUser),
  invites: z.array(PendingInvite),
});
export type AdminOverview = z.infer<typeof AdminOverview>;

/** The body of `POST /api/admin/invites`: the Invite, and its link, shown only now. */
export const CreateInviteResponse = z.object({ invite: PendingInvite, url: z.string() });
export type CreateInviteResponse = z.infer<typeof CreateInviteResponse>;

/** The body of `POST /api/admin/users/:id/reset-link`: the link, shown only now, and its expiry. */
export const ResetLinkResponse = z.object({ url: z.string(), expiresAt: z.string() });
export type ResetLinkResponse = z.infer<typeof ResetLinkResponse>;

/**
 * A link's token, as its page sends it: any string. One that can't be a real
 * token, too long or malformed, answers as any dead link does.
 */
const LinkToken = z.string();

/** The body of `POST /api/invites/check` and `POST /api/reset-links/check`. */
export const CheckLinkRequest = z.object({ token: LinkToken });
export type CheckLinkRequest = z.input<typeof CheckLinkRequest>;

/** The body of `POST /api/invites/accept`: the invitee's own Email and Password. */
export const AcceptInviteRequest = z.object({ token: LinkToken, email: Email, password: Password });
export type AcceptInviteRequest = z.input<typeof AcceptInviteRequest>;

/** The body of `POST /api/reset-links/check`'s answer: whose Password the link sets. */
export const ResetLinkCheckResponse = z.object({ email: z.string() });
export type ResetLinkCheckResponse = z.infer<typeof ResetLinkCheckResponse>;

/** The body of `POST /api/reset-links/use`: the new Password. */
export const UseResetLinkRequest = z.object({ token: LinkToken, password: Password });
export type UseResetLinkRequest = z.input<typeof UseResetLinkRequest>;
