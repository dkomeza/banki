import type { QueryClient } from "@tanstack/react-query";
import { signedInQueryKey } from "./signed-in-key";

// Who is signed in changes on sign-out, on a 401 that sends to sign-in, and on
// a sign-in, Setup, accepted Invite or used Reset link. Each change starts
// from a cache holding nothing of the User before, so nothing of theirs can
// show to the next one in the same tab. This module loads no auth client, so
// code that only updates the cache needn't either.

/** The setup-status query's key: the one thing that doesn't depend on who is signed in. */
export const setupStatusQueryKey = ["setup-status"] as const;

/** Drops every cached query but whether Setup is done, and marks this browser signed out. */
export function forgetSignedInUser(queryClient: QueryClient) {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== setupStatusQueryKey[0] });
  queryClient.setQueryData(signedInQueryKey, null);
}

/**
 * After a request signed this browser in: drops what the cache held, notes
 * Setup is done, and reads who is signed in now with `check`.
 */
export async function startSignedIn(
  queryClient: QueryClient,
  check: (queryClient: QueryClient) => Promise<boolean>,
): Promise<boolean> {
  forgetSignedInUser(queryClient);
  queryClient.setQueryData(setupStatusQueryKey, { setUp: true });
  return check(queryClient);
}
