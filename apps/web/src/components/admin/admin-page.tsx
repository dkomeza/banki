import { Link } from "@tanstack/react-router";
import { ChevronDown, ChevronLeft, KeyRound, Link2, Trash2 } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { LinkBox } from "@/components/admin/link-box";
import {
  type AdminUser,
  type FreshLink,
  NOTE_MAX,
  type PendingInvite,
  type PreviewState,
  formatDate,
  formatWhen,
  relative,
} from "@/components/admin/prototype-data";
import { RemoveUserDialog } from "@/components/admin/remove-user-dialog";
import { type AdminPrototype, useAdminPrototype } from "@/components/admin/use-admin-prototype";
import { Page } from "@/components/page";
import { Field, OUTLINE_PILL, PILL } from "@/components/settings/parts";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// PROTOTYPE (BAN-118), Variant b, "One list, from Settings": the Admin
// reaches the page from a row in Settings' Account card, and Back returns
// there. Users and pending Invites are one list of people, an Invite being
// someone who hasn't joined yet. A row opens in place to show its actions,
// and a link just made shows inside its row.

type Open = { kind: "user" | "invite"; id: string } | undefined;

export function AdminPage({ admin, state }: { admin: string; state: PreviewState }) {
  const proto = useAdminPrototype(admin, state);
  const [open, setOpen] = useState<Open>(() =>
    state === "invite-created"
      ? { kind: "invite", id: proto.invites[0]?.id ?? "" }
      : state === "reset-created"
        ? { kind: "user", id: proto.users[1]?.id ?? "" }
        : undefined,
  );
  const [inviting, setInviting] = useState(false);
  const toggle = (next: NonNullable<Open>) =>
    setOpen((o) => (o?.kind === next.kind && o.id === next.id ? undefined : next));
  const others = proto.users.length - 1;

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
              <p className="text-sm text-muted-foreground">
                {proto.users.length} {proto.users.length === 1 ? "User" : "Users"}
                {proto.invites.length > 0 &&
                  `, ${proto.invites.length} pending ${proto.invites.length === 1 ? "Invite" : "Invites"}`}
              </p>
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
              onMake={(note) => {
                proto.makeInvite(note);
                setInviting(false);
                // The new Invite is first in the list: open it, to show its link.
                setOpen({ kind: "invite", id: "fresh" });
              }}
            />
          )}

          <ul className="-mx-2 flex flex-col">
            {proto.users.map((user) => (
              <UserRow
                key={user.id}
                user={user}
                fresh={
                  proto.fresh?.kind === "reset" && proto.fresh.email === user.email
                    ? proto.fresh
                    : undefined
                }
                open={open?.kind === "user" && open.id === user.id}
                onToggle={() => toggle({ kind: "user", id: user.id })}
                proto={proto}
              />
            ))}
            {proto.invites.map((invite, index) => (
              <InviteRow
                key={invite.id}
                invite={invite}
                fresh={index === 0 && proto.fresh?.kind === "invite" ? proto.fresh : undefined}
                open={
                  open?.kind === "invite" &&
                  (open.id === invite.id || (open.id === "fresh" && index === 0))
                }
                onToggle={() => toggle({ kind: "invite", id: invite.id })}
                proto={proto}
              />
            ))}
          </ul>

          {others === 0 && proto.invites.length === 0 && (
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

      {proto.removing !== undefined && (
        <RemoveUserDialog
          email={proto.removing.email}
          open
          onOpenChange={(next) => {
            if (!next) proto.setRemoving(undefined);
          }}
          onRemove={() => {
            if (proto.removing !== undefined) proto.remove(proto.removing);
            setOpen(undefined);
          }}
        />
      )}
    </Page>
  );
}

function InviteForm({
  onCancel,
  onMake,
}: {
  onCancel: () => void;
  onMake: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  const tooLong = note.trim().length > NOTE_MAX;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!tooLong) onMake(note);
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4 rounded-xl bg-muted p-4">
      <p className="text-[0.95rem]">
        You'll get a link to send them. They open it and pick their own Email and Password. It works
        once, for 7 days.
      </p>
      <Field
        label="Note (optional)"
        placeholder="for Ania"
        autoFocus
        value={note}
        onChange={(event) => setNote(event.target.value)}
        hint="Only you see it, to tell your Invites apart."
        error={tooLong ? `Keep it to ${NOTE_MAX} characters.` : undefined}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" className={PILL}>
          Make Invite
        </Button>
        <Button type="button" variant="ghost" size="lg" className={PILL} onClick={onCancel}>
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

/** A row of the list: a button that opens its panel, or plain for the Admin. */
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
  proto,
}: {
  invite: PendingInvite;
  fresh: FreshLink | undefined;
  open: boolean;
  onToggle: () => void;
  proto: AdminPrototype;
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
                {invite.note === "" ? "Invite" : `Invite ${invite.note}`}
              </span>
              <Tag>Pending</Tag>
            </span>
            <span className="block text-sm text-muted-foreground">
              Expires {relative(invite.expiresAt)}
            </span>
          </span>
        </>
      }
    >
      {fresh !== undefined && <FreshLinkBlock fresh={fresh} />}
      <p className="text-sm text-muted-foreground">
        Made {formatWhen(invite.createdAt)}. Works until {formatWhen(invite.expiresAt)}.
      </p>
      <div>
        <Button
          variant="outline"
          size="lg"
          className={OUTLINE_PILL}
          onClick={() => proto.cancelInvite(invite.id)}
        >
          Cancel Invite
        </Button>
      </div>
    </RowShell>
  );
}

function UserRow({
  user,
  fresh,
  open,
  onToggle,
  proto,
}: {
  user: AdminUser;
  fresh: FreshLink | undefined;
  open: boolean;
  onToggle: () => void;
  proto: AdminPrototype;
}) {
  return (
    <RowShell
      open={open}
      {...(user.isAdmin ? {} : { onToggle })}
      head={
        <>
          <Avatar email={user.email} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="truncate text-[1.05rem] font-medium">{user.email}</span>
              {user.isAdmin && <Tag accent>Admin</Tag>}
              {user.isAdmin && <Tag>You</Tag>}
            </span>
            <span className="block text-sm text-muted-foreground">
              Joined {formatDate(user.joinedAt)}
              {user.resetExpiresAt !== undefined && (
                <span className="text-foreground">
                  , Reset link expires {relative(user.resetExpiresAt)}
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
          {user.resetExpiresAt === undefined
            ? "Make a Reset link and send it to them. It works once, for 24 hours."
            : `A Reset link is pending until ${formatWhen(user.resetExpiresAt)}. A new one replaces it.`}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="lg"
          className={OUTLINE_PILL}
          onClick={() => proto.makeReset(user)}
        >
          <KeyRound aria-hidden />
          {user.resetExpiresAt === undefined ? "Make Reset link" : "Make a new one"}
        </Button>
        {user.resetExpiresAt !== undefined && (
          <Button
            variant="ghost"
            size="lg"
            className={PILL}
            onClick={() => proto.cancelReset(user)}
          >
            Cancel Reset link
          </Button>
        )}
      </div>
      <hr className="my-1" />
      <div>
        <Button
          variant="outline"
          size="lg"
          className={cn(OUTLINE_PILL, "text-destructive hover:text-destructive")}
          onClick={() => proto.setRemoving(user)}
        >
          <Trash2 aria-hidden />
          Remove User
        </Button>
      </div>
    </RowShell>
  );
}
