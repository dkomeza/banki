import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { AdminPage } from "@/components/admin/admin-page";
import { NotFound } from "@/components/not-found";
import { Page } from "@/components/page";
import { adminQueryOptions } from "@/lib/admin";
import { meQueryOptions } from "@/lib/me";

// The Admin screen (ADR-0037): only the Admin's. Anyone else gets Not found,
// as the API answers them, and nothing of it is loaded.
export const Route = createFileRoute("/_shell/admin")({
  loader: async ({ context: { queryClient } }) => {
    const me = await queryClient.ensureQueryData(meQueryOptions);
    if (me.admin) await queryClient.ensureQueryData(adminQueryOptions());
  },
  component: AdminRoute,
});

function AdminRoute() {
  const { data: me } = useSuspenseQuery(meQueryOptions);
  if (me.admin) return <AdminPage />;
  return (
    <Page width="reading">
      <NotFound title="Page not found" />
    </Page>
  );
}
