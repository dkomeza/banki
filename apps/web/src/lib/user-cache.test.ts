import { QueryClient } from "@tanstack/react-query";
import { describe, expect, test } from "vitest";
import { signedInQueryKey } from "./signed-in-key";
import { forgetSignedInUser, setupStatusQueryKey, startSignedIn } from "./user-cache";

/** A cache holding what User A's screens loaded. */
function cacheOfA() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(setupStatusQueryKey, { setUp: true });
  queryClient.setQueryData(signedInQueryKey, { email: "a@example.com" });
  queryClient.setQueryData(["me"], { email: "a@example.com", admin: true });
  queryClient.setQueryData(["admin"], { users: [{ email: "b@example.com" }], invites: [] });
  queryClient.setQueryData(["decks", "list"], [{ id: "a-deck" }]);
  return queryClient;
}

describe("startSignedIn", () => {
  test("keeps nothing User A's cache held once User B signs in, Setup done", async () => {
    const queryClient = cacheOfA();

    await startSignedIn(queryClient, async (client) => {
      client.setQueryData(signedInQueryKey, { email: "b@example.com" });
      return true;
    });

    expect(queryClient.getQueryData(["admin"])).toBeUndefined();
    expect(queryClient.getQueryData(["decks", "list"])).toBeUndefined();
    expect(queryClient.getQueryData(["me"])).toBeUndefined();
    expect(queryClient.getQueryData(signedInQueryKey)).toEqual({ email: "b@example.com" });
    expect(queryClient.getQueryData(setupStatusQueryKey)).toEqual({ setUp: true });
  });
});

describe("forgetSignedInUser", () => {
  test("drops every query but whether Setup is done, and marks the browser signed out", () => {
    const queryClient = cacheOfA();

    forgetSignedInUser(queryClient);

    expect(
      queryClient
        .getQueryCache()
        .getAll()
        .map((query) => query.queryKey),
    ).toEqual([setupStatusQueryKey, signedInQueryKey]);
    expect(queryClient.getQueryData(signedInQueryKey)).toBeNull();
  });
});
