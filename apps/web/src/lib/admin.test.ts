import { describe, expect, test } from "vitest";
import { inHowLong, peopleCount } from "./admin";

const NOW = new Date("2026-10-26T12:00:00.000Z");
const later = (ms: number) => new Date(NOW.getTime() + ms).toISOString();
const HOUR = 60 * 60 * 1000;

describe("inHowLong", () => {
  test.each([
    [7 * 24 * HOUR, "in 7 days"],
    [4 * 24 * HOUR + 21 * HOUR, "in 5 days"],
    [24 * HOUR, "in 24 hours"],
    [3 * HOUR, "in 3 hours"],
    [40 * 60 * 1000, "in 40 minutes"],
    [30 * 1000, "in a minute"],
  ])("%i ms ahead reads %s", (ms, label) => {
    expect(inHowLong(later(ms), NOW)).toBe(label);
  });
});

describe("peopleCount", () => {
  test("names the Users, and the pending Invites when there are any", () => {
    expect(peopleCount({ users: [1], invites: [] })).toBe("1 User");
    expect(peopleCount({ users: [1, 2], invites: [1] })).toBe("2 Users, 1 pending Invite");
    expect(peopleCount({ users: [1], invites: [1, 2] })).toBe("1 User, 2 pending Invites");
  });
});
