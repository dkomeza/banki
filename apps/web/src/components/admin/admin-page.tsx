import { Dialog } from "@base-ui/react/dialog";
import { KeyRound, X } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { LinkBox } from "@/components/admin/link-box";
import {
  type AdminUser,
  type FreshLink,
  NOTE_MAX,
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

// PROTOTYPE (BAN-118), Variant c, "Ledger and a link sheet": the Admin
// reaches the page from the sidebar's foot, by their own account, and from
// Settings' title on phones. Users are a ledger (a table from 768 px) with
// their actions spelled out on each row; Invites sit under it, the form
// beside the pending list from 768 px. A link just made opens in a dialog of
// its own, a sheet on phones, so it can't be missed or scrolled past.

export function AdminPage({ admin, state }: { admin: string; state: PreviewState }) {
  const proto = useAdminPrototype(admin, state);
  return (
    <Page width="cards">
      <div className="flex flex-col gap-8 lg:gap-10">
        <div className="flex flex-col gap-2">
          <h1 className="text-[2.25rem] leading-none font-semibold tracking-[-0.035em] lg:text-5xl">
            Admin
          </h1>
        </div>
        <div className="flex flex-col gap-5 lg:gap-6">
          <UsersLedger proto={proto} />
          <InvitesColumn proto={proto} />
        </div>
      </div>
      <FreshLinkDialog fresh={proto.fresh} onDone={proto.dismissFresh} />
      {proto.removing !== undefined && (
        <RemoveUserDialog
          email={proto.removing.email}
          open
          onOpenChange={(open) => {
            if (!open) proto.setRemoving(undefined);
          }}
          onRemove={() => {
            if (proto.removing !== undefined) proto.remove(proto.removing);
          }}
        />
      )}
    </Page>
  );
}

function Card({
  id,
  title,
  aside,
  children,
  className,
}: {
  id: string;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn(
        "flex flex-col gap-5 rounded-[1.25rem] border bg-card p-5 text-card-foreground sm:p-6",
        className,
      )}
    >
      <div className="flex items-baseline gap-3">
        <h2 id={`${id}-title`} className="flex-1 text-xl font-semibold tracking-tight">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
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

function UsersLedger({ proto }: { proto: AdminPrototype }) {
  return (
    <Card
      id="users"
      title="Users"
      aside={<span className="text-sm text-muted-foreground">{proto.users.length}</span>}
    >
      {/* From 768 px: a table. */}
      <table className="hidden w-full table-fixed border-collapse text-left md:table">
        <colgroup>
          <col />
          <col className="w-28" />
          <col className="w-40" />
          <col className="w-64" />
        </colgroup>
        <thead>
          <tr className="border-b text-sm text-muted-foreground">
            <th scope="col" className="pb-2.5 font-normal">
              Email
            </th>
            <th scope="col" className="pb-2.5 font-normal">
              Joined
            </th>
            <th scope="col" className="pb-2.5 font-normal">
              Reset link
            </th>
            <th scope="col" className="pb-2.5">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {proto.users.map((user) => (
            <tr key={user.id} className="border-b last:border-b-0">
              <td className="truncate py-3.5 pr-4 font-medium">{user.email}</td>
              <td className="py-3.5 pr-4 text-sm whitespace-nowrap text-muted-foreground">
                {formatDate(user.joinedAt)}
              </td>
              <td className="py-3.5 pr-4 text-sm whitespace-nowrap">
                <ResetCell user={user} proto={proto} />
              </td>
              <td className="py-3.5 text-right whitespace-nowrap">
                {user.isAdmin ? (
                  <span className="inline-flex gap-1.5">
                    <Tag accent>Admin</Tag>
                    <Tag>You</Tag>
                  </span>
                ) : (
                  <UserActions user={user} proto={proto} />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Below 768 px: a row each, its actions under it. */}
      <ul className="flex flex-col md:hidden">
        {proto.users.map((user) => (
          <li
            key={user.id}
            className="flex flex-col gap-3 border-b py-4 first:pt-0 last:border-b-0 last:pb-0"
          >
            <div className="min-w-0">
              <p className="flex min-w-0 items-center gap-2">
                <span className="truncate text-[1.05rem] font-medium">{user.email}</span>
                {user.isAdmin && <Tag accent>Admin</Tag>}
                {user.isAdmin && <Tag>You</Tag>}
              </p>
              <p className="text-sm text-muted-foreground">Joined {formatDate(user.joinedAt)}</p>
              {user.resetExpiresAt !== undefined && (
                <p className="mt-1 flex items-center gap-1.5 text-sm">
                  <KeyRound aria-hidden className="size-3.5 text-muted-foreground" />
                  Reset link expires {relative(user.resetExpiresAt)}
                </p>
              )}
            </div>
            {!user.isAdmin && (
              <div className="flex flex-wrap gap-2">
                <UserActions user={user} proto={proto} />
              </div>
            )}
          </li>
        ))}
      </ul>

      {proto.users.length === 1 && (
        <p className="rounded-xl bg-muted p-4 text-[0.95rem] text-muted-foreground">
          Only you so far. Make an Invite to add someone.
        </p>
      )}
    </Card>
  );
}

function ResetCell({ user, proto }: { user: AdminUser; proto: AdminPrototype }) {
  if (user.resetExpiresAt === undefined) return <span className="text-muted-foreground">None</span>;
  return (
    <span className="flex items-center gap-1">
      <span>Expires {relative(user.resetExpiresAt)}</span>
      <Button
        variant="ghost"
        size="icon-sm"
        className="rounded-full text-muted-foreground"
        aria-label={`Cancel the Reset link for ${user.email}`}
        onClick={() => proto.cancelReset(user)}
      >
        <X aria-hidden />
      </Button>
    </span>
  );
}

function UserActions({ user, proto }: { user: AdminUser; proto: AdminPrototype }) {
  return (
    <span className="inline-flex flex-wrap gap-2">
      <Button
        variant="outline"
        size="sm"
        className={cn(OUTLINE_PILL, "lg:h-8 lg:px-3.5")}
        onClick={() => proto.makeReset(user)}
      >
        {user.resetExpiresAt === undefined ? "Make Reset link" : "New Reset link"}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className={cn(PILL, "text-destructive hover:text-destructive lg:h-8 lg:px-3.5")}
        onClick={() => proto.setRemoving(user)}
      >
        Remove
      </Button>
    </span>
  );
}

function InvitesColumn({ proto }: { proto: AdminPrototype }) {
  const [note, setNote] = useState("");
  const tooLong = note.trim().length > NOTE_MAX;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (tooLong) return;
    proto.makeInvite(note);
    setNote("");
  };
  return (
    <Card id="invites" title="Invites">
      <div className="flex flex-col gap-5 md:grid md:grid-cols-2 md:items-start md:gap-6">
        <form noValidate onSubmit={submit} className="flex flex-col gap-3 rounded-xl bg-muted p-4">
          <Field
            label="Note (optional)"
            placeholder="for Ania"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            hint="Only you see it, to tell your Invites apart."
            error={tooLong ? `Keep it to ${NOTE_MAX} characters.` : undefined}
          />
          <Button type="submit" size="lg" className={cn(PILL, "w-full")}>
            Make Invite
          </Button>
        </form>
        <div className="flex flex-col gap-2">
          <h3 className="text-sm text-muted-foreground">Pending</h3>
          {proto.invites.length === 0 ? (
            <p className="text-[0.95rem] text-muted-foreground">
              None. An Invite waits here until it's used, cancelled or 7 days old.
            </p>
          ) : (
            <ul className="flex flex-col">
              {proto.invites.map((invite) => (
                <li
                  key={invite.id}
                  className="flex items-center gap-2 border-b py-2.5 last:border-b-0"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "truncate font-medium",
                        invite.note === "" && "text-muted-foreground",
                      )}
                    >
                      {invite.note === "" ? "No note" : invite.note}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Expires {relative(invite.expiresAt)}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="rounded-full text-muted-foreground"
                    aria-label={`Cancel the Invite ${invite.note}`}
                    onClick={() => proto.cancelInvite(invite.id)}
                  >
                    <X aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        An Invite lets one person make an account, once, for 7 days. Each link is shown once. Lost
        one? Cancel it and make another.
      </p>
    </Card>
  );
}

/** The link just made, in a dialog of its own: a sheet from the bottom on phones. */
function FreshLinkDialog({ fresh, onDone }: { fresh: FreshLink | undefined; onDone: () => void }) {
  return (
    <Dialog.Root
      open={fresh !== undefined}
      onOpenChange={(open) => {
        if (!open) onDone();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-foreground/30 backdrop-blur-[2px] transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none dark:bg-black/50" />
        <Dialog.Popup className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92svh] flex-col gap-5 overflow-y-auto rounded-t-[1.5rem] border bg-card p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-card-foreground shadow-xl transition-[opacity,translate] data-[ending-style]:translate-y-8 data-[ending-style]:opacity-0 data-[starting-style]:translate-y-8 data-[starting-style]:opacity-0 motion-reduce:transition-none sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[min(34rem,calc(100vw-3rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[1.25rem] sm:pb-6">
          {fresh !== undefined && (
            <>
              <div className="flex flex-col gap-1.5">
                <Dialog.Title className="text-xl font-semibold tracking-tight">
                  {fresh.kind === "invite"
                    ? fresh.note === ""
                      ? "Invite link"
                      : `Invite link ${fresh.note}`
                    : "Reset link"}
                </Dialog.Title>
                <Dialog.Description className="text-[0.95rem] text-muted-foreground">
                  {fresh.kind === "invite" ? (
                    <>
                      Send it however you like. It lets one person make an account, until{" "}
                      {formatWhen(fresh.expiresAt)}.
                    </>
                  ) : (
                    <>
                      Send it to <span className="font-medium text-foreground">{fresh.email}</span>.
                      It sets a new Password and signs them out everywhere else, until{" "}
                      {formatWhen(fresh.expiresAt)}.
                    </>
                  )}
                </Dialog.Description>
              </div>
              <LinkBox
                url={fresh.url}
                label={fresh.kind === "invite" ? "Invite link" : "Reset link"}
              />
              <p className="flex items-start gap-2.5 rounded-xl bg-accent p-3.5 text-[0.95rem]">
                This is the only time Banki shows it. If it gets lost, cancel it and make a new one.
              </p>
              <div className="flex justify-end">
                <Dialog.Close
                  render={<Button variant="outline" size="lg" className={OUTLINE_PILL} />}
                >
                  Done
                </Dialog.Close>
              </div>
            </>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
