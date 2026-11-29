import { KeyRound, Trash2, X } from "lucide-react";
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
import { Field, OUTLINE_PILL, PILL, SettingsCard } from "@/components/settings/parts";
import { TileMenu } from "@/components/tile-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// PROTOTYPE (BAN-118), Variant a, "Cards, from the nav": Admin is a nav
// destination of its own. The page is Settings' kind of page: Invite someone
// first and full width, then Users and Pending Invites as masonry cards. A
// link just made shows in place, on the accent, where it was made.

export function AdminPage({ admin, state }: { admin: string; state: PreviewState }) {
  const proto = useAdminPrototype(admin, state);
  return (
    <Page width="cards">
      <div className="flex flex-col gap-8 lg:gap-10">
        <h1 className="text-[2.25rem] leading-none font-semibold tracking-[-0.035em] lg:text-5xl">
          Admin
        </h1>
        <InviteCard proto={proto} />
        <div className="gap-x-5 md:columns-2 lg:gap-x-6 [&>section]:mb-5 [&>section]:break-inside-avoid lg:[&>section]:mb-6">
          <UsersCard proto={proto} />
          <InvitesCard proto={proto} />
        </div>
      </div>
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

/** Shown once, right where the link was made, on the accent. */
function FreshLinkPanel({ fresh, onDone }: { fresh: FreshLink; onDone: () => void }) {
  return (
    <div role="status" className="flex flex-col gap-3 rounded-xl bg-accent p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium [overflow-wrap:anywhere]">
            {fresh.kind === "invite"
              ? fresh.note === ""
                ? "Invite made"
                : `Invite made ${fresh.note}`
              : `Reset link made for ${fresh.email}`}
          </p>
          <p className="text-sm text-muted-foreground">
            Copy it now: Banki shows it only this once. Works until {formatWhen(fresh.expiresAt)}.
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Done"
          className="-mt-1 -mr-1 rounded-full"
          onClick={onDone}
        >
          <X aria-hidden />
        </Button>
      </div>
      <LinkBox url={fresh.url} label={fresh.kind === "invite" ? "Invite link" : "Reset link"} />
    </div>
  );
}

function InviteCard({ proto }: { proto: AdminPrototype }) {
  const [note, setNote] = useState("");
  const fresh = proto.fresh?.kind === "invite" ? proto.fresh : undefined;
  const tooLong = note.trim().length > NOTE_MAX;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (tooLong) return;
    proto.makeInvite(note);
    setNote("");
  };
  return (
    <SettingsCard id="invite" title="Invite someone">
      <p className="-mt-2 max-w-prose text-[0.95rem] text-muted-foreground">
        An Invite is a link for one person: they open it and pick their own Email and Password. It
        works once, for 7 days.
      </p>
      {fresh !== undefined ? (
        <FreshLinkPanel fresh={fresh} onDone={proto.dismissFresh} />
      ) : (
        <form
          noValidate
          onSubmit={submit}
          className="flex flex-col gap-3 rounded-xl bg-muted p-4 md:flex-row md:items-start"
        >
          <div className="min-w-0 flex-1">
            <Field
              label="Note (optional)"
              placeholder="for Ania"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              hint={`Only you see it, in Pending Invites. Up to ${NOTE_MAX} characters.`}
              error={tooLong ? `Keep it to ${NOTE_MAX} characters.` : undefined}
            />
          </div>
          <Button type="submit" size="lg" className={cn(PILL, "md:mt-[1.6rem] lg:h-11")}>
            Make Invite
          </Button>
        </form>
      )}
    </SettingsCard>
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

function UsersCard({ proto }: { proto: AdminPrototype }) {
  return (
    <SettingsCard id="users" title="Users">
      <ul className="flex flex-col gap-4">
        {proto.users.map((user, index) => (
          <li key={user.id} className="flex flex-col gap-4">
            {index > 0 && <hr />}
            <UserRow user={user} proto={proto} />
          </li>
        ))}
      </ul>
      {proto.users.length === 1 && (
        <p className="text-sm text-muted-foreground">
          Only you so far. Make an Invite to add someone.
        </p>
      )}
    </SettingsCard>
  );
}

function UserRow({ user, proto }: { user: AdminUser; proto: AdminPrototype }) {
  const fresh =
    proto.fresh?.kind === "reset" && proto.fresh.email === user.email ? proto.fresh : undefined;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex min-w-0 items-center gap-2">
            <span className="truncate text-[1.05rem] font-medium">{user.email}</span>
            {user.isAdmin && <Tag accent>Admin</Tag>}
            {user.isAdmin && <Tag>You</Tag>}
          </p>
          <p className="text-sm text-muted-foreground">Joined {formatDate(user.joinedAt)}</p>
        </div>
        {!user.isAdmin && (
          <TileMenu
            label={`Actions for ${user.email}`}
            className="bg-transparent shadow-none lg:opacity-100"
            actions={[
              {
                label:
                  user.resetExpiresAt === undefined ? "Make Reset link" : "Make a new Reset link",
                icon: <KeyRound aria-hidden />,
                onClick: () => proto.makeReset(user),
              },
              {
                label: "Remove User",
                icon: <Trash2 aria-hidden />,
                danger: true,
                onClick: () => proto.setRemoving(user),
              },
            ]}
          />
        )}
      </div>
      {fresh !== undefined ? (
        <FreshLinkPanel fresh={fresh} onDone={proto.dismissFresh} />
      ) : (
        user.resetExpiresAt !== undefined && (
          <div className="flex items-center gap-3 rounded-xl bg-muted px-4 py-2.5">
            <KeyRound aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <p className="min-w-0 flex-1 text-sm">
              Reset link pending, expires {relative(user.resetExpiresAt)}
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="rounded-full"
              onClick={() => proto.cancelReset(user)}
            >
              Cancel
            </Button>
          </div>
        )
      )}
    </div>
  );
}

function InvitesCard({ proto }: { proto: AdminPrototype }) {
  return (
    <SettingsCard id="pending-invites" title="Pending Invites">
      {proto.invites.length === 0 ? (
        <p className="text-[0.95rem] text-muted-foreground">
          None. An Invite shows here until it's used, cancelled or expires.
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {proto.invites.map((invite, index) => (
            <li key={invite.id} className="flex flex-col gap-4">
              {index > 0 && <hr />}
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "truncate text-[1.05rem] font-medium",
                      invite.note === "" && "text-muted-foreground",
                    )}
                  >
                    {invite.note === "" ? "No note" : invite.note}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Made {relative(invite.createdAt)}, expires {relative(invite.expiresAt)}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="lg"
                  className={OUTLINE_PILL}
                  aria-label={`Cancel Invite ${invite.note}`}
                  onClick={() => proto.cancelInvite(invite.id)}
                >
                  Cancel
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {proto.invites.length > 0 && (
        <p className="text-sm text-muted-foreground">Lost a link? Cancel it and make a new one.</p>
      )}
    </SettingsCard>
  );
}
