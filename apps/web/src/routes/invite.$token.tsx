import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@banki/shared";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { FormError } from "@/components/auth-card";
import { DeadLink, LinkPage } from "@/components/link-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type AcceptOutcome, acceptInvite, checkInvite, linkFailureMessage } from "@/lib/links";
import { signedInAs } from "@/lib/signed-in";

// An Invite's page (ADR-0037): the invitee picks their own Email and Password
// and becomes a User, signed in.
export const Route = createFileRoute("/invite/$token")({
  component: InvitePage,
});

function InvitePage() {
  const { token } = Route.useParams();
  return (
    <LinkPage
      title="Join Banki"
      description="You're invited. Pick the Email and Password you'll sign in with."
      check={{ queryKey: ["invite-check", token], queryFn: () => checkInvite(token) }}
      renderForm={() => <InviteForm token={token} />}
    />
  );
}

type Refusal = Exclude<AcceptOutcome, { ok: true }>;

const passwordProblem = (password: string, confirmation: string) => {
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    return `The Password must be ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters.`;
  }
  if (password !== confirmation) return "The Passwords don't match.";
  return undefined;
};

function refusalMessage(refusal: Refusal): string {
  switch (refusal.reason) {
    case "email_taken":
      return "That Email belongs to someone else.";
    case "invalid_email":
      return "Enter an email address, like name@example.com.";
    case "invalid_request":
      return "Check the Email and the Password.";
    default:
      return linkFailureMessage(refusal);
  }
}

function InviteForm({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string>();
  const [dead, setDead] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = passwordProblem(password, confirmation);
    if (problem !== undefined) {
      setError(problem);
      return;
    }
    setSubmitting(true);
    setError(undefined);
    const outcome = await acceptInvite({ token, email, password });
    if (outcome.ok) {
      await signedInAs(queryClient).catch(() => false);
      await navigate({ to: "/", replace: true });
      return;
    }
    setSubmitting(false);
    if (outcome.reason === "dead_link") setDead(true);
    else setError(refusalMessage(outcome));
  };

  if (dead) return <DeadLink />;
  return (
    <form className="flex flex-col gap-4" onSubmit={(event) => void onSubmit(event)}>
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={PASSWORD_MIN_LENGTH}
          maxLength={PASSWORD_MAX_LENGTH}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="confirmation">Confirm password</Label>
        <Input
          id="confirmation"
          type="password"
          autoComplete="new-password"
          required
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
        />
      </div>
      {error && <FormError>{error}</FormError>}
      <Button type="submit" disabled={submitting}>
        {submitting ? "Joining…" : "Join Banki"}
      </Button>
    </form>
  );
}
