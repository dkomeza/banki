# Every reference stays within its User's records

This amends ADR-0001, which built nothing for cross-User isolation and tested none of it. Before a second User can sign in (BAN-118), the database itself keeps a record from pointing at another User's: each foreign key between two User-owned tables is composite, matching `user_id` as well as the id. `(deck_id, user_id)` refers to `deck(id, user_id)`, and the same goes for a Deck's Folder, a Folder's parent, an Import's, a Plan's and a Tuning log row's Deck. The referenced tables get a unique index on `(id, user_id)` for it. The repositories keep the checks they already make, so a request naming another User's record still answers `not_found` exactly as for an unknown one, and the database is the backstop when a future write path forgets.

Every signed-in route is proven by one table-driven test, `routes/isolation.test.ts`: the signed-in User calls each route that names a record with another User's id, gets the same response, byte for byte, as for an unknown id, and leaves every row and file of the other User unchanged. The test fails on any signed-in route the table doesn't list, so a new route gets its row before it lands.

## Considered Options

- **Checks in the repositories and tests only**: no migration, and today's code already passes. But the invariant would live in convention, and every new write path, written by an agent or not, would have to remember it.
- **SQLite triggers**: no table rebuild, and they could cover every reference, but drizzle-kit doesn't model them, and a later migration that rebuilds a table drops its triggers without a word.
- **A foreign-id case beside each route's own tests**: reads naturally next to the feature, but nothing notices a new route that has none.

## Consequences

- One migration rebuilds the six tables, done while Production holds a single User. It fails if any existing row already points at another User's record, rather than carrying it over.
- `card.import_id` stays a single-column foreign key, the one exception: its `ON DELETE SET NULL` can't be composite in SQLite, which would null `user_id` too. Only an Import's confirm sets it, from the Import's own row, looked up by User.
- A Review's `card_id` and `deck_id`, and a Progress reset's `card_id`, keep no foreign key at all (ADR-0018): they are written only from a Card already looked up by User.
- A write that breaks the rule anyway fails on the foreign key and answers 500, like any other bug.
- Every new signed-in route adds its row to the isolation table.
