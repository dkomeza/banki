import { INVITE_NOTE_MAX_LENGTH } from "@banki/shared";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronDown, ChevronLeft, KeyRound, Link2, Trash2 } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { LinkBox } from "@/components/admin/link-box";
import { RemoveUserDialog } from "@/components/admin/remove-user-dialog";
import { FormError } from "@/components/auth-card";
import { Page } from "@/components/page";
import { Field, OUTLINE_PILL, PILL } from "@/components/settings/parts";
import { Button } from "@/components/ui/button";
import {
  type AdminUser,
  type FreshLink,
  type PendingInvite,
  adminQueryOptions,
  cancelInvite,
  cancelResetLink,
  formatDate,
  formatWhen,
  inHowLong,
  makeInvite,
  makeResetLink,
  peopleCount,
  removeUser,
} from "@/lib/admin";
import { cn } from "@/lib/utils";

// The Admin screen (ADR-0037), reached from Settings' Account card: one list
// of people, the Users first, then the pending Invites as people who haven't
// joined yet. A row opens in place to show its actions, and a link just made
// shows inside its row, only then.

/** The row that is open, if any. */
type Open = { kind: "user" | "invite"; id: string } | undefined;

/** A request under way, or its refusal, for the row it belongs to. */
type RowState = { key: string; busy: boolean; error?: string } | undefined;

export function AdminPage() {
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(adminQueryOptions());
  const [open, setOpen] = useState<Open>();
  const [inviting, setInviting] = useState(false);
  const [fresh, setFresh] = useState<FreshLink>();
  const [removing, setRemoving] = useState<AdminUser>();
  const [row, setRow] = useState<RowState>();

  const refresh = () => queryClient.invalidateQueries({ queryKey: adminQueryOptions().queryKey });
  const toggle = (next: NonNullable<Open>) => {
    setOpen((current) =>
      current?.kind === next.kind && current.id === next.id ? undefined : next,
    );
    setRow(undefined);
  };

  /** Runs one row's request, showing it under way, then its refusal or `done`. */
  const run = async <T,>(
    key: string,
    request: () => Promise<{ ok: true; value: T } | { ok: false; message: string }>,
    done: (value: T) => void,
  ) => {
    setRow({ key, busy: true });
    const outcome = await request();
    if (outcome.ok) {
      done(outcome.value);
      setRow(undefined);
    } else {
      setRow({ key, busy: false, error: outcome.message });
    }
    await refresh();
  };

  const others = data.users.filter((user) => !user.admin).length;

  return (
    <Page width="reading">
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-4">
          <Link
            to="/settings"
            className="-ml-2 flex h-11 w-fit items-center gap-1 rounded-full pr-3 pl-1.5 text-sm text-muted-foreground no-underline outline-none hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid lg:h-8"
          >
            <ChevronLeft aria-hidden className="size-4" />
            Settings
          </Link>
          <h1 className="text-[2.25rem] leading-none font-semibold tracking-[-0.035em] lg:text-5xl">
            Admin
          </h1>
        </div>

        <section
          aria-labelledby="people-title"
          className="flex flex-col gap-5 rounded-[1.25rem] border bg-card p-5 text-card-foreground sm:p-6"
        >
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <h2 id="people-title" className="text-xl font-semibold tracking-tight">
                People
              </h2>
              <p className="text-sm text-muted-foreground">{peopleCount(data)}</p>
            </div>
            {!inviting && (
              <Button
                size="lg"
                className={PILL}
                onClick={() => {
                  setInviting(true);
                  setOpen(undefined);
                }}
              >
                Invite someone
              </Button>
            )}
          </div>

          {inviting && (
            <InviteForm
              onCancel={() => setInviting(false)}
              onMade={({ invite, url }) => {
                setInviting(false);
                setFresh({ kind: "invite", inviteId: invite.id, url });
                setOpen({ kind: "invite", id: invite.id });
                void refresh();
              }}
            />
          )}

          <ul className="-mx-2 flex flex-col">
            {data.users.map((user) => (
              <UserRow
                key={user.id}
                user={user}
                fresh={fresh?.kind === "reset" && fresh.userId === user.id ? fresh : undefined}
                open={open?.kind === "user" && open.id === user.id}
                onToggle={() => toggle({ kind: "user", id: user.id })}
                state={row?.key === user.id ? row : undefined}
                onMakeReset={() =>
                  void run(
                    user.id,
                    () => makeResetLink(user.id),
                    ({ url }) => setFresh({ kind: "reset", userId: user.id, url }),
                  )
                }
                onCancelReset={() =>
                  void run(
                    user.id,
                    () => cancelResetLink(user.id),
                    () => setFresh(undefined),
                  )
                }
                onRemove={() => setRemoving(user)}
              />
            ))}
            {data.invites.map((invite) => (
              <InviteRow
                key={invite.id}
                invite={invite}
                fresh={fresh?.kind === "invite" && fresh.inviteId === invite.id ? fresh : undefined}
                open={open?.kind === "invite" && open.id === invite.id}
                onToggle={() => toggle({ kind: "invite", id: invite.id })}
                state={row?.key === invite.id ? row : undefined}
                onCancel={() =>
                  void run(
                    invite.id,
                    () => cancelInvite(invite.id),
                    () => {
                      setOpen(undefined);
                      if (fresh?.kind === "invite" && fresh.inviteId === invite.id) {
                        setFresh(undefined);
                      }
                    },
                  )
                }
              />
            ))}
          </ul>

          {others === 0 && data.invites.length === 0 && (
            <p className="rounded-xl border border-dashed p-4 text-[0.95rem] text-muted-foreground">
              Only you so far. Invite someone and they'll show here until they join.
            </p>
          )}
        </section>

        <p className="max-w-prose text-sm text-muted-foreground">
          Banki shows a link only once, when it's made. If one gets lost, cancel it and make
          another.
        </p>
      </div>

      {removing !== undefined && (
        <RemoveUserDialog
          email={removing.email}
          onClose={() => setRemoving(undefined)}
          onRemove={async () => {
            const outcome = await removeUser(removing.id);
            await refresh();
            if (!outcome.ok) return outcome.message;
            setRemoving(undefined);
            setOpen(undefined);
            if (fresh?.kind === "reset" && fresh.userId === removing.id) setFresh(undefined);
            return undefined;
          }}
        />
      )}
    </Page>
  );
}

function InviteForm({
  onCancel,
  onMade,
}: {
  onCancel: () => void;
  onMade: (made: { invite: PendingInvite; url: string }) => void;
}) {
  const [note, setNote] = useState("");
  const [making, setMaking] = useState(false);
  const [error, setError] = useState<string>();
  const tooLong = note.trim().length > INVITE_NOTE_MAX_LENGTH;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (tooLong || making) return;
    setMaking(true);
    setError(undefined);
    const outcome = await makeInvite(note);
    setMaking(false);
    if (outcome.ok) onMade(outcome.value);
    else setError(outcome.message);
  };
  return (
    <form
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-4 rounded-xl bg-muted p-4"
    >
      <p className="text-[0.95rem]">
        You'll get a link to send them. They open it and pick their own Email and Password. It works
        once, for 7 days.
      </p>
      <Field
        label="Note (optional)"
        placeholder="for Ola"
        autoFocus
        value={note}
        readOnly={making}
        onChange={(event) => setNote(event.target.value)}
        hint="Only you see it, to tell your Invites apart."
        error={tooLong ? `Keep it to ${INVITE_NOTE_MAX_LENGTH} characters.` : undefined}
      />
      {error !== undefined && <FormError>{error}</FormError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" className={PILL} disabled={making}>
          {making ? "Making…" : "Make Invite"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          className={PILL}
          disabled={making}
          onClick={onCancel}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

function Avatar({ email, pending = false }: { email?: string; pending?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold uppercase",
        pending
          ? "border-[1.5px] border-dashed border-input text-muted-foreground"
          : "bg-primary/12 text-primary",
      )}
    >
      {pending ? <Link2 className="size-4" /> : email?.[0]}
    </span>
  );
}

function Tag({ children, accent = false }: { children: ReactNode; accent?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-2 text-xs font-medium",
        accent ? "bg-primary/12 text-primary" : "bg-muted text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}

/** A row of the list: a button that opens its panel in place, or plain for the Admin. */
function RowShell({
  head,
  open,
  onToggle,
  children,
}: {
  head: ReactNode;
  open: boolean;
  onToggle?: () => void;
  children?: ReactNode;
}) {
  return (
    <li className={cn("rounded-2xl", open && "bg-muted/60")}>
      {onToggle === undefined ? (
        <div className="flex min-h-16 items-center gap-3 px-2 py-2">{head}</div>
      ) : (
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-h-16 w-full items-center gap-3 rounded-2xl px-2 py-2 text-left outline-none hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid"
        >
          {head}
          <ChevronDown
            aria-hidden
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
              open && "rotate-180",
            )}
          />
        </button>
      )}
      {open && <div className="flex flex-col gap-3 px-2 pt-1 pb-3 sm:pl-15">{children}</div>}
    </li>
  );
}

function FreshLinkBlock({ fresh }: { fresh: FreshLink }) {
  return (
    <div role="status" className="flex flex-col gap-3 rounded-xl bg-accent p-4">
      <p className="text-[0.95rem]">
        <span className="font-medium">
          {fresh.kind === "invite" ? "Here's the Invite link." : "Here's their Reset link."}
        </span>{" "}
        Copy it now: it's shown only this once.
      </p>
      <LinkBox url={fresh.url} label={fresh.kind === "invite" ? "Invite link" : "Reset link"} />
    </div>
  );
}

function InviteRow({
  invite,
  fresh,
  open,
  onToggle,
  state,
  onCancel,
}: {
  invite: PendingInvite;
  fresh: FreshLink | undefined;
  open: boolean;
  onToggle: () => void;
  state: RowState;
  onCancel: () => void;
}) {
  return (
    <RowShell
      open={open}
      onToggle={onToggle}
      head={
        <>
          <Avatar pending />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="truncate text-[1.05rem] font-medium">
                {invite.note === null ? "Invite" : `Invite ${invite.note}`}
              </span>
              <Tag>Pending</Tag>
            </span>
            <span className="block text-sm text-muted-foreground" data-invite-expiry>
              Expires {inHowLong(invite.expiresAt)}
            </span>
          </span>
        </>
      }
    >
      {fresh !== undefined && <FreshLinkBlock fresh={fresh} />}
      <p className="text-sm text-muted-foreground" data-invite-expiry>
        Made {formatWhen(invite.createdAt)}. Works until {formatWhen(invite.expiresAt)}.
      </p>
      <div>
        <Button
          variant="outline"
          size="lg"
          className={OUTLINE_PILL}
          disabled={state?.busy === true}
          onClick={onCancel}
        >
          {state?.busy === true ? "Cancelling…" : "Cancel Invite"}
        </Button>
      </div>
      {state?.error !== undefined && <FormError>{state.error}</FormError>}
    </RowShell>
  );
}

function UserRow({
  user,
  fresh,
  open,
  onToggle,
  state,
  onMakeReset,
  onCancelReset,
  onRemove,
}: {
  user: AdminUser;
  fresh: FreshLink | undefined;
  open: boolean;
  onToggle: () => void;
  state: RowState;
  onMakeReset: () => void;
  onCancelReset: () => void;
  onRemove: () => void;
}) {
  const busy = state?.busy === true;
  return (
    <RowShell
      open={open}
      // The Admin can't make a Reset link for themself or remove themself: no actions.
      {...(user.admin ? {} : { onToggle })}
      head={
        <>
          <Avatar email={user.email} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="truncate text-[1.05rem] font-medium">{user.email}</span>
              {user.admin && <Tag accent>Admin</Tag>}
              {user.admin && <Tag>You</Tag>}
            </span>
            <span className="block text-sm text-muted-foreground">
              <span {...(user.admin ? { "data-admin-joined": true } : {})}>
                Joined {formatDate(user.joinedAt)}
              </span>
              {user.resetLinkExpiresAt !== null && (
                <span className="text-foreground">
                  , Reset link expires {inHowLong(user.resetLinkExpiresAt)}
                </span>
              )}
            </span>
          </span>
        </>
      }
    >
      {fresh !== undefined && <FreshLinkBlock fresh={fresh} />}
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">Forgot their Password?</p>
        <p className="text-sm text-muted-foreground">
          {user.resetLinkExpiresAt === null
            ? "Make a Reset link and send it to them. It works once, for 24 hours."
            : `A Reset link is pending until ${formatWhen(user.resetLinkExpiresAt)}. A new one replaces it.`}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="lg"
          className={OUTLINE_PILL}
          disabled={busy}
          onClick={onMakeReset}
        >
          <KeyRound aria-hidden />
          {user.resetLinkExpiresAt === null ? "Make Reset link" : "Make a new one"}
        </Button>
        {user.resetLinkExpiresAt !== null && (
          <Button
            variant="ghost"
            size="lg"
            className={PILL}
            disabled={busy}
            onClick={onCancelReset}
          >
            Cancel Reset link
          </Button>
        )}
      </div>
      {state?.error !== undefined && <FormError>{state.error}</FormError>}
      <hr className="my-1" />
      <div>
        <Button
          variant="outline"
          size="lg"
          className={cn(OUTLINE_PILL, "text-destructive hover:text-destructive")}
          disabled={busy}
          onClick={onRemove}
        >
          <Trash2 aria-hidden />
          Remove User
        </Button>
      </div>
    </RowShell>
  );
}
