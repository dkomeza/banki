// PROTOTYPE (BAN-118): the Admin screen's data, faked on the client. There is
// no /api/admin yet. Everything is fixed, "now" included, so shots are stable.

export const NOW = new Date("2026-11-29T14:30:00Z");

export const PREVIEW_STATE_NAMES = ["empty", "invite-created", "reset-created", "remove"] as const;
export type PreviewState = (typeof PREVIEW_STATE_NAMES)[number] | undefined;

export function previewState(value: unknown): PreviewState {
  return PREVIEW_STATE_NAMES.find((name) => name === value);
}

export type AdminUser = {
  id: string;
  email: string;
  joinedAt: Date;
  isAdmin: boolean;
  /** The pending Reset link's expiry, if the User has one. */
  resetExpiresAt?: Date;
};

export type PendingInvite = {
  id: string;
  note: string;
  createdAt: Date;
  expiresAt: Date;
};

/** A link just made: shown once, then only its note and expiry remain. */
export type FreshLink =
  | { kind: "invite"; url: string; note: string; expiresAt: Date }
  | { kind: "reset"; url: string; email: string; expiresAt: Date };

export const SECOND_USER: AdminUser = {
  id: "u2",
  email: "ola@example.com",
  joinedAt: new Date("2026-11-03T18:12:00Z"),
  isAdmin: false,
};

export const PENDING_INVITE: PendingInvite = {
  id: "i1",
  note: "for Marek",
  createdAt: new Date("2026-11-27T09:40:00Z"),
  expiresAt: new Date("2026-12-04T09:40:00Z"),
};

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

const INVITE_TOKEN = "q7Hc2mVtR0sYx9LkPe4WbN3aZf8uJd1GoTiEn6Xr5Uw";
const RESET_TOKEN = "Lm4Vz8KqT2nWc0YpRj7Hs3XaEb9Fu6GdNi1Ok5Pt2Qe";

export function inviteUrl(token = INVITE_TOKEN) {
  return `${window.location.origin}/invite/${token}`;
}

export function resetUrl(token = RESET_TOKEN) {
  return `${window.location.origin}/reset-password/${token}`;
}

export function freshInvite(note: string): FreshLink {
  return { kind: "invite", url: inviteUrl(), note, expiresAt: new Date(NOW.getTime() + 7 * DAY) };
}

export function freshReset(email: string): FreshLink {
  return { kind: "reset", url: resetUrl(), email, expiresAt: new Date(NOW.getTime() + 24 * HOUR) };
}

/** The screen's data for a state: the Admin first, then the others. */
export function initialData(admin: string, state: PreviewState) {
  const me: AdminUser = {
    id: "u1",
    email: admin,
    joinedAt: new Date("2026-03-14T10:05:00Z"),
    isAdmin: true,
  };
  if (state === "empty") {
    return {
      users: [me],
      invites: [] as PendingInvite[],
      fresh: undefined as FreshLink | undefined,
    };
  }
  const fresh =
    state === "invite-created"
      ? freshInvite("for Kasia")
      : state === "reset-created"
        ? freshReset(SECOND_USER.email)
        : undefined;
  const second =
    state === "reset-created" && fresh !== undefined
      ? { ...SECOND_USER, resetExpiresAt: fresh.expiresAt }
      : SECOND_USER;
  const invites =
    state === "invite-created" && fresh?.kind === "invite"
      ? [
          {
            id: "i2",
            note: fresh.note,
            createdAt: NOW,
            expiresAt: fresh.expiresAt,
          },
          PENDING_INVITE,
        ]
      : [PENDING_INVITE];
  return { users: [me, second], invites, fresh };
}

export const NOTE_MAX = 60;

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const shortDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

/** "14 Mar 2026" */
export function formatDate(date: Date) {
  return dateFormat.format(date);
}

/** "4 Dec, 09:40" */
export function formatWhen(date: Date) {
  return `${shortDate.format(date)}, ${timeFormat.format(date)}`;
}

/** "in 5 days", "in 24 hours", "today", "2 days ago", from the fixed NOW. */
export function relative(date: Date) {
  const diff = date.getTime() - NOW.getTime();
  const abs = Math.abs(diff);
  const amount =
    abs >= 2 * DAY
      ? `${Math.round(abs / DAY)} days`
      : abs >= DAY
        ? abs < 1.5 * DAY && diff > 0
          ? `${Math.round(abs / HOUR)} hours`
          : "1 day"
        : abs >= HOUR
          ? `${Math.round(abs / HOUR)} hours`
          : "";
  if (amount === "") return "just now";
  return diff > 0 ? `in ${amount}` : `${amount} ago`;
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
