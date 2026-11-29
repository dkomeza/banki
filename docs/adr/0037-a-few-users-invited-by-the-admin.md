# A few Users, invited by the Admin

This supersedes the single-User parts of ADR-0001, ADR-0005 and ADR-0006; the rest of them stands (every record scoped by User, better-auth with sign-up disabled, the Setup token, scrypt, no cookie cache, a real Email that is never verified). Banki goes from one User to a few, invite-only, and still never sends mail. The User who did Setup is the **Admin**, stored as a `role` on the `user` row so more could come later. On the Admin screen they make an **Invite**, a one-time link that lets one person pick their own Email and Password and become a User, and a **Reset link**, a one-time link that sets a forgotten Password for an existing User, since the CLI reset is the server operator's and Banki can't email anyone. ADR-0036 made the database keep every User's records apart before this.

Both links carry 32 random bytes and are stored only as a hash, the way a Password is, so a link is shown once, when it is made, and a lost one is cancelled and made again. An Invite isn't tied to an Email: Banki can't verify one, so the invitee picks their own, and an Email already taken is refused. An Invite lasts 7 days and a Reset link 24 hours, a Reset link being the bigger prize, since it takes over a User who holds data. Each works once, can be cancelled, and leaves no row behind once used, cancelled or expired; used, expired, cancelled and unknown links all answer the same error.

## Considered Options

- **better-auth's admin plugin**: it has roles, user creation and removal, and setting a Password, but also impersonation, bans and sessions management, each another endpoint `authRoutes` would have to fence off. Banki keeps forwarding only sign-in, sign-out, get-session and change-password to better-auth, and its own `/api/admin` routes do the rest, creating Users with better-auth's default ids and scrypt hash as Setup does.
- **An Invite tied to an Email**: the Admin types the invitee's Email and the link works only for it. But Banki can't check the address is theirs, so it would only add a typo to fix.
- **Open sign-up**, or sign-up behind a shared code: no Admin needed, but anyone who finds the installation's address could make a User and spend its disk.

## Consequences

- A signed-in User who isn't the Admin gets the same 404 from every `/api/admin` route as from an unknown path, and each one has its row in the isolation test (ADR-0036).
- Removing a User deletes their rows in one transaction, every `user_id` cascading, which signs them out everywhere; their next request is a plain 401, and nothing remembers they existed. Their Image files and staged Import files go straight after, with the hourly sweeps as the backstop.
- `banki reset-password` needs `--email` once there is more than one User.
- Each User has their own API key, Timezone and Settings, so the Grader bills each User's own OpenRouter account. A Review's suggested Rating is still taken from the client (ADR-0028): a User can only skew their own Grader agreement.
- The Seed data gets a second User and a pending Invite whose token no one knows, so Edge holds two Users and a known token never lets anyone make one there.
