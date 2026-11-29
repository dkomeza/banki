import { SEED_IDS } from "../../apps/api/src/seed/seed-ids.ts";

// The route manifest: how the `ui` script shoots each route of the web app's
// route tree, keyed by its full path as apps/web/src/routeTree.gen.ts names it.
// A route with no entry is shot signed in, at its own path.
//
// - `path`: the one concrete path to shoot a route with params (`$…`) at, built
//   from the Seed data's fixed IDs, such as
//   `"/decks/$deckId": { path: \`/decks/${SEED_IDS.deck}\` }`. A route with
//   params needs one: `ui compare` fails without it.
// - `mode`: `signed-out` (set up and seeded, not signed in) or `before-setup`
//   (not set up yet).
// - `mask`: CSS selectors of content that differs on every run, such as a
//   measured latency or random content. Every shot hides it, keeping its
//   place on the page (on both sides of `ui compare`), so it never counts as
//   a change, whatever its size.
//
// An issue that adds a routed screen with params or a sign-in mode adds its
// entry here, with any fixed ID it needs in SEED_IDS, and a screen with
// content that differs on every run masks it here.

export type RouteEntry = {
  path?: string;
  mode?: "signed-out" | "before-setup";
  mask?: readonly string[];
};

export type RouteManifest = Readonly<Record<string, RouteEntry>>;

export const ROUTES: RouteManifest = {
  "/login": { mode: "signed-out" },
  "/setup": { mode: "before-setup" },
  "/decks/$deckId": { path: `/decks/${SEED_IDS.deck}` },
  "/folders/$folderId": { path: `/folders/${SEED_IDS.folder}` },
  // Calculus 2, in write-and-grade: the study screen at its fullest.
  "/decks/$deckId/study": { path: `/decks/${SEED_IDS.decks.calculus2}/study` },
  "/decks/$deckId/settings": { path: `/decks/${SEED_IDS.deck}/settings` },
  "/decks/$deckId/cards/new": { path: `/decks/${SEED_IDS.deck}/cards/new` },
  "/decks/$deckId/import": { path: `/decks/${SEED_IDS.deck}/import` },
  // Calculus 2, which has Macros of its own.
  "/decks/$deckId/prompt": { path: `/decks/${SEED_IDS.decks.calculus2}/prompt` },
  "/imports/$importId": { path: `/imports/${SEED_IDS.import}` },
  "/cards/$cardId": { path: `/cards/${SEED_IDS.card}` },
  "/deleted": {},
  "/statistics": {},
  "/decks/$deckId/statistics": { path: `/decks/${SEED_IDS.decks.capitals}/statistics` },
  // The Admin joined when the stack was set up, and the seeded Invite expires
  // relative to the API's real clock (seed/others.ts), not the shots' fixed one.
  "/admin": { mask: ["[data-admin-joined]", "[data-invite-expiry]"] },
  // No one knows a seeded link's token, so these show a dead link: the
  // Invite's and the second User's IDs aren't tokens.
  "/invite/$token": { path: `/invite/${SEED_IDS.invite}`, mode: "signed-out" },
  "/reset-password/$token": {
    path: `/reset-password/${SEED_IDS.otherUser.id}`,
    mode: "signed-out",
  },
};
