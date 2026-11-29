import { useState } from "react";
import {
  type AdminUser,
  NOW,
  type PendingInvite,
  type PreviewState,
  freshInvite,
  freshReset,
  initialData,
} from "@/components/admin/prototype-data";

// PROTOTYPE (BAN-118): the Admin screen's state, in memory only. A `?state=`
// sets where it starts; after that the screen's buttons drive it.

export function useAdminPrototype(admin: string, state: PreviewState) {
  const [data, setData] = useState(() => initialData(admin, state));
  const [removing, setRemoving] = useState<AdminUser | undefined>(() =>
    state === "remove" ? data.users[1] : undefined,
  );

  const makeInvite = (note: string) => {
    const fresh = freshInvite(note.trim());
    const invite: PendingInvite = {
      id: `i${Math.random()}`,
      note: note.trim(),
      createdAt: NOW,
      expiresAt: fresh.expiresAt,
    };
    setData((d) => ({ ...d, invites: [invite, ...d.invites], fresh }));
  };

  const cancelInvite = (id: string) =>
    setData((d) => ({
      ...d,
      invites: d.invites.filter((invite) => invite.id !== id),
      fresh: d.fresh?.kind === "invite" ? undefined : d.fresh,
    }));

  const makeReset = (user: AdminUser) => {
    const fresh = freshReset(user.email);
    setData((d) => ({
      ...d,
      fresh,
      users: d.users.map((u) => (u.id === user.id ? { ...u, resetExpiresAt: fresh.expiresAt } : u)),
    }));
  };

  const cancelReset = (user: AdminUser) =>
    setData((d) => ({
      ...d,
      fresh: d.fresh?.kind === "reset" && d.fresh.email === user.email ? undefined : d.fresh,
      users: d.users.map((u) => {
        if (u.id !== user.id) return u;
        const { resetExpiresAt: _, ...rest } = u;
        return rest;
      }),
    }));

  const remove = (user: AdminUser) => {
    setData((d) => ({
      ...d,
      users: d.users.filter((u) => u.id !== user.id),
      fresh: d.fresh?.kind === "reset" && d.fresh.email === user.email ? undefined : d.fresh,
    }));
    setRemoving(undefined);
  };

  const dismissFresh = () => setData((d) => ({ ...d, fresh: undefined }));

  return {
    users: data.users,
    invites: data.invites,
    fresh: data.fresh,
    removing,
    setRemoving,
    makeInvite,
    cancelInvite,
    makeReset,
    cancelReset,
    remove,
    dismissFresh,
  };
}

export type AdminPrototype = ReturnType<typeof useAdminPrototype>;
