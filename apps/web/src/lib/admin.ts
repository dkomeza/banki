import {
  AdminOverview,
  CreateInviteResponse,
  type PendingInvite,
  ResetLinkResponse,
} from "@banki/shared";
import { queryOptions } from "@tanstack/react-query";
import { type ApiClient, api } from "./api";
import { ApiRequestError } from "./query";

// The Admin screen's data (ADR-0037): the Users and the pending Invites, and
// what the Admin does with them.

export type { AdminUser, PendingInvite } from "@banki/shared";

export const adminQueryOptions = (client: ApiClient = api) =>
  queryOptions({
    queryKey: ["admin"],
    queryFn: async () => {
      const res = await client.api.admin.$get();
      if (!res.ok) throw new ApiRequestError(res.status);
      return AdminOverview.parse(await res.json());
    },
  });

/** A link just made: shown only now, inside the row of whom or what it is for. */
export type FreshLink =
  | { kind: "invite"; inviteId: string; url: string }
  | { kind: "reset"; userId: string; url: string };

/** What a request that changes something answers: done, or a message saying why not. */
export type Done<T = undefined> = { ok: true; value: T } | { ok: false; message: string };

const CANT_REACH = "Can't reach Banki. Check your connection and try again.";
const GONE = "That's gone already. The list is up to date now.";

async function sending<T>(
  request: () => Promise<Response>,
  read: (res: Response) => Promise<T>,
  refusal: (res: Response) => string = (res) => (res.status === 404 ? GONE : CANT_REACH),
): Promise<Done<T>> {
  let res: Response;
  try {
    res = await request();
  } catch {
    return { ok: false, message: CANT_REACH };
  }
  if (!res.ok) return { ok: false, message: refusal(res) };
  return { ok: true, value: await read(res) };
}

const nothing = async () => undefined;

/** Makes an Invite with `note` (blank for none); answers it and its link. */
export const makeInvite = (note: string, client: ApiClient = api) =>
  sending(
    () => client.api.admin.invites.$post({ json: { note } }),
    async (res): Promise<{ invite: PendingInvite; url: string }> =>
      CreateInviteResponse.parse(await res.json()),
    (res) => (res.status === 400 ? "Keep the note to 60 characters." : CANT_REACH),
  );

export const cancelInvite = (id: string, client: ApiClient = api) =>
  sending(() => client.api.admin.invites[":id"].$delete({ param: { id } }), nothing);

/** Makes a Reset link for the User `id`, in place of any they had; answers its link. */
export const makeResetLink = (id: string, client: ApiClient = api) =>
  sending(
    () => client.api.admin.users[":id"]["reset-link"].$post({ param: { id } }),
    async (res) => ResetLinkResponse.parse(await res.json()),
  );

export const cancelResetLink = (id: string, client: ApiClient = api) =>
  sending(() => client.api.admin.users[":id"]["reset-link"].$delete({ param: { id } }), nothing);

export const removeUser = (id: string, client: ApiClient = api) =>
  sending(() => client.api.admin.users[":id"].$delete({ param: { id } }), nothing);

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/** "in 5 days", "in 24 hours", "in 40 minutes": how long until `at`, from `now`. */
export function inHowLong(at: string, now = new Date()): string {
  const left = Date.parse(at) - now.getTime();
  if (left >= 1.5 * DAY_MS) return `in ${Math.round(left / DAY_MS)} days`;
  if (left >= 1.5 * HOUR_MS) return `in ${Math.round(left / HOUR_MS)} hours`;
  if (left >= 1.5 * 60_000) return `in ${Math.round(left / 60_000)} minutes`;
  return "in a minute";
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const whenFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** "14 Mar 2026", in this browser's zone. */
export const formatDate = (at: string) => dateFormat.format(new Date(at));

/** "4 Dec, 09:40", in this browser's zone. */
export const formatWhen = (at: string) => whenFormat.format(new Date(at));

/** "2 Users, 1 pending Invite". */
export function peopleCount({ users, invites }: { users: unknown[]; invites: unknown[] }) {
  const userCount = `${users.length} ${users.length === 1 ? "User" : "Users"}`;
  if (invites.length === 0) return userCount;
  return `${userCount}, ${invites.length} pending ${invites.length === 1 ? "Invite" : "Invites"}`;
}
