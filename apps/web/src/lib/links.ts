import { ApiError, ResetLinkCheckResponse } from "@banki/shared";
import { type ApiClient, api } from "./api";
import { retryAfter, tryAgainIn } from "./setup";

// An Invite's and a Reset link's pages (ADR-0037): each checks its link when it
// opens, then submits it with the form.

/** Why a link's request didn't go through. */
export type LinkFailure =
  | { reason: "dead_link" | "network" }
  | { reason: "rate_limited"; retryAfterSeconds: number | undefined };

/** The failures every link request shares, from a response that isn't OK. */
function failureOf(res: Response): LinkFailure {
  if (res.status === 410) return { reason: "dead_link" };
  if (res.status === 429) {
    return { reason: "rate_limited", retryAfterSeconds: retryAfter(res, "retry-after") };
  }
  return { reason: "network" };
}

/** What a link's page says about a failure that isn't the dead link's own message. */
export function linkFailureMessage(failure: LinkFailure): string {
  if (failure.reason === "rate_limited") return tryAgainIn(failure.retryAfterSeconds);
  return "Can't reach Banki. Check your connection and try again.";
}

/** Sends `request`, answering its response, or a network failure. */
async function sending(request: () => Promise<Response>): Promise<Response | LinkFailure> {
  try {
    return await request();
  } catch {
    return { reason: "network" };
  }
}

/** Whether the Invite `token` still works. */
export async function checkInvite(
  token: string,
  client: ApiClient = api,
): Promise<{ ok: true } | ({ ok: false } & LinkFailure)> {
  const res = await sending(() => client.api.invites.check.$post({ json: { token } }));
  if (!(res instanceof Response)) return { ok: false, ...res };
  return res.ok ? { ok: true } : { ok: false, ...failureOf(res) };
}

/** Whose Password the Reset link `token` sets, while it works. */
export async function checkResetLink(
  token: string,
  client: ApiClient = api,
): Promise<{ ok: true; email: string } | ({ ok: false } & LinkFailure)> {
  const res = await sending(() => client.api["reset-links"].check.$post({ json: { token } }));
  if (!(res instanceof Response)) return { ok: false, ...res };
  if (!res.ok) return { ok: false, ...failureOf(res) };
  return { ok: true, email: ResetLinkCheckResponse.parse(await res.json()).email };
}

export type AcceptOutcome =
  | { ok: true }
  | ({ ok: false } & LinkFailure)
  | { ok: false; reason: "email_taken" | "invalid_email" | "invalid_request" };

/** Accepts the Invite `token` with the Email and Password the invitee picked; signs them in. */
export async function acceptInvite(
  body: { token: string; email: string; password: string },
  client: ApiClient = api,
): Promise<AcceptOutcome> {
  const res = await sending(() => client.api.invites.accept.$post({ json: body }));
  if (!(res instanceof Response)) return { ok: false, ...res };
  if (res.ok) return { ok: true };
  if (res.status === 409) return { ok: false, reason: "email_taken" };
  if (res.status === 400) {
    const parsed = ApiError.safeParse(await res.json().catch(() => undefined));
    const invalidEmail = parsed.success && parsed.data.error.code === "invalid_email";
    return { ok: false, reason: invalidEmail ? "invalid_email" : "invalid_request" };
  }
  return { ok: false, ...failureOf(res) };
}

export type ResetOutcome =
  | { ok: true }
  | ({ ok: false } & LinkFailure)
  | { ok: false; reason: "invalid_request" };

/** Uses the Reset link `token`: sets the new Password and signs this browser in. */
export async function submitResetLink(
  body: { token: string; password: string },
  client: ApiClient = api,
): Promise<ResetOutcome> {
  const res = await sending(() => client.api["reset-links"].use.$post({ json: body }));
  if (!(res instanceof Response)) return { ok: false, ...res };
  if (res.ok) return { ok: true };
  if (res.status === 400) return { ok: false, reason: "invalid_request" };
  return { ok: false, ...failureOf(res) };
}
