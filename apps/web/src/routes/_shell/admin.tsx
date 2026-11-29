import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { AdminPage } from "@/components/admin/admin-page";
import { previewState } from "@/components/admin/prototype-data";
import { meQueryOptions } from "@/lib/me";

// PROTOTYPE (BAN-118): the Admin screen, its data faked on the client.
// `?state=` starts it in one of the brief's states (see PREVIEW_STATES).
export const Route = createFileRoute("/_shell/admin")({
  validateSearch: (search: Record<string, unknown>): { state?: string } =>
    typeof search["state"] === "string" ? { state: search["state"] } : {},
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(meQueryOptions),
  component: AdminRoute,
});

function AdminRoute() {
  const state = previewState(Route.useSearch().state);
  const { data: me } = useSuspenseQuery(meQueryOptions);
  // Keyed by the state, so stepping through states starts each one afresh.
  return <AdminPage key={state ?? "default"} admin={me.email} state={state} />;
}
