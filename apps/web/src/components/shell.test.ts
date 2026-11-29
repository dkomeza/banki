import { describe, expect, test } from "vitest";
import { activeProps } from "./shell";

describe("activeProps", () => {
  test("keeps Settings current on the Admin screen, for the Admin", () => {
    expect(activeProps("/settings", "/admin", true)).toEqual({ "aria-current": "page" });
  });

  test("leaves every item alone on anyone else's /admin, as on an unknown path", () => {
    for (const to of ["/", "/statistics", "/settings"] as const) {
      expect(activeProps(to, "/admin", false)).toEqual({});
    }
  });

  test("keeps Home current on a deck, folder or card page", () => {
    expect(activeProps("/", "/decks/42", false)).toEqual({ "aria-current": "page" });
  });
});
