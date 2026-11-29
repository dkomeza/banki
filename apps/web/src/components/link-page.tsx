import { DEAD_LINK_MESSAGE } from "@banki/shared";
import { useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { type ReactNode, useState } from "react";
import { AuthCard, FormError } from "@/components/auth-card";
import { Button } from "@/components/ui/button";
import { type LinkFailure, linkFailureMessage } from "@/lib/links";
import { signedInQueryOptions } from "@/lib/signed-in";
import { useSignOut } from "@/lib/use-sign-out";

// An Invite's and a Reset link's pages (ADR-0037): Setup's card outside the
// shell, which asks a signed-in browser to sign out first, then checks the
// link before it shows the form.

/** A link check's answer: it works (with what it found), or why not. */
type Checked<T> = ({ ok: true } & T) | ({ ok: false } & LinkFailure);

/**
 * The card a link page shows: the sign-out prompt while this browser is
 * signed in; otherwise the link's check, then `renderForm` with what it found, or
 * the dead-link message in its place.
 */
export function LinkPage<T>({
  title,
  description,
  check,
  renderForm,
}: {
  title: string;
  description: string;
  /** The check, keyed by the link it checks; it runs once this browser is signed out. */
  check: { queryKey: readonly unknown[]; queryFn: () => Promise<Checked<T>> };
  renderForm: (found: T) => ReactNode;
}) {
  const { data: signedIn } = useQuery(signedInQueryOptions);
  const checked = useQuery({
    ...check,
    enabled: signedIn === null,
    // A link is checked once per opening; the form's submit answers for it after.
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  });

  let content: ReactNode;
  if (signedIn) {
    content = <SignedInPrompt email={signedIn.email} />;
  } else if (checked.data === undefined) {
    content = (
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
        Checking the link…
      </p>
    );
  } else if (checked.data.ok) {
    content = renderForm(checked.data);
  } else if (checked.data.reason === "dead_link") {
    content = <DeadLink />;
  } else {
    const failure = checked.data;
    content = (
      <div className="flex flex-col gap-4">
        <FormError>{linkFailureMessage(failure)}</FormError>
        <Button variant="outline" onClick={() => void checked.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <AuthCard title={title} description={description}>
      {content}
    </AuthCard>
  );
}

/** What a used, expired, cancelled or unknown link shows in place of its form. */
export function DeadLink() {
  return (
    <p role="alert" className="text-[0.95rem]">
      {DEAD_LINK_MESSAGE}
    </p>
  );
}

/** A signed-in browser's prompt: the link is for someone signed out. */
function SignedInPrompt({ email }: { email: string }) {
  const { signOut, failed } = useSignOut({ stay: true });
  const [signingOut, setSigningOut] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[0.95rem]">
        You're signed in as <span className="font-medium [overflow-wrap:anywhere]">{email}</span>.
        Sign out to use this link.
      </p>
      <Button
        disabled={signingOut}
        onClick={() => {
          setSigningOut(true);
          void signOut().finally(() => setSigningOut(false));
        }}
      >
        {signingOut ? "Signing out…" : "Sign out"}
      </Button>
      {failed && <FormError>Couldn't sign out. Try again.</FormError>}
    </div>
  );
}
