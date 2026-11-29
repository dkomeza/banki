import type { Queryable } from "../db/database";
import { createCardRepository } from "../repositories/cards";
import { createDeckRepository } from "../repositories/decks";
import { createInviteRepository } from "../repositories/invites";
import { insertUser } from "../repositories/user";
import { SEED_IDS, SEED_OTHER_EMAIL } from "./seed-ids";

// The Seed data beside the Admin's (ADR-0037): a second User with Decks of
// their own, whom no one can sign in as, and one pending Invite whose token no
// one knows, so the Admin screen has someone to list and Edge never holds a
// known way in.

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** How long before the seed time the second User joined. */
const JOINED_DAYS_AGO = 26;

/** How long before the seed time the Invite was made: it expires in about 5 days. */
const INVITE_MADE_MS_AGO = 2 * DAY_MS + 2 * HOUR_MS + 20 * 60 * 1000;

const DECKS = [
  {
    id: SEED_IDS.otherUser.decks.italian,
    daysAgo: 25,
    name: "Italian phrases",
    description: "For the trip in spring.",
    cards: [
      {
        id: "5eed0000-0000-4000-8000-00000000b0c1",
        front: "Dov'è la stazione?",
        back: "Where is the station?",
      },
      {
        id: "5eed0000-0000-4000-8000-00000000b0c2",
        front: "Un caffè, per favore.",
        back: "A coffee, please.",
      },
    ],
  },
  {
    id: SEED_IDS.otherUser.decks.anatomy,
    daysAgo: 18,
    name: "Anatomy: bones of the hand",
    description: null,
    cards: [
      {
        id: "5eed0000-0000-4000-8000-00000000b0c3",
        front: "How many carpal bones are there?",
        back: "Eight",
      },
    ],
  },
  {
    id: SEED_IDS.otherUser.decks.driving,
    daysAgo: 4,
    name: "Driving theory",
    description: null,
    cards: [],
  },
] as const;

/**
 * Writes the second User, with their Decks, and the pending Invite, timed
 * relative to `now`. `passwordHash` is the hash of a Password no one knows.
 *
 * The Invite is made relative to `now`, or to `realNow` when that is later:
 * the API checks an Invite against its own clock, so one made relative to a
 * seed time long past (the `ui` script's fixed `SEED_NOW`) would have expired
 * already, and the Admin screen would never list it.
 */
export function writeOthersSeed({
  db,
  now,
  passwordHash,
  realNow = new Date(),
}: {
  db: Queryable;
  now: Date;
  passwordHash: string;
  realNow?: Date;
}): void {
  const userId = SEED_IDS.otherUser.id;
  insertUser(
    db,
    {
      userId,
      accountId: `${userId}-account`,
      email: SEED_OTHER_EMAIL,
      passwordHash,
      now: new Date(now.getTime() - JOINED_DAYS_AGO * DAY_MS),
    },
    "user",
  );

  const decks = createDeckRepository(db);
  const cards = createCardRepository(db);
  for (const { id, daysAgo, name, description, cards: deckCards } of DECKS) {
    const at = new Date(now.getTime() - daysAgo * DAY_MS);
    const created = decks.create(userId, { name, description, folderId: null }, { id, now: at });
    if (typeof created === "string") throw new Error(`The seed Deck ${name} is ${created}`);
    for (const [n, { id: cardId, front, back }] of deckCards.entries()) {
      const card = cards.create(
        userId,
        id,
        { front, back, tags: [], gradingNotes: null },
        { id: cardId, now: new Date(at.getTime() + (n + 1) * HOUR_MS) },
      );
      if (typeof card === "string" || "deckFull" in card) {
        throw new Error(`A seed Card of ${name} wasn't written`);
      }
    }
  }

  const base = Math.max(now.getTime(), realNow.getTime());
  createInviteRepository(db).create("for Marek", {
    id: SEED_IDS.invite,
    now: new Date(base - INVITE_MADE_MS_AGO),
  });
}
