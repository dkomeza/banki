import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@banki/shared";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { FormError } from "@/components/auth-card";
import { DeadLink, LinkPage } from "@/components/link-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { checkResetLink, linkFailureMessage, submitResetLink } from "@/lib/links";
import { signedInAs } from "@/lib/signed-in";

// A Reset link's page (ADR-0037): a new Password, twice. Using it signs that
// User out everywhere, then in on this browser.
export const Route = createFileRoute("/reset-password/$token")({
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { token } = Route.useParams();
  return (
    <LinkPage
      title="Set a new Password"
      description="Every device gets signed out, and this one signed in."
      check={{ queryKey: ["reset-link-check", token], queryFn: () => checkResetLink(token) }}
      renderForm={({ email }) => <ResetForm token={token} email={email} />}
    />
  );
}

function ResetForm({ token, email }: { token: string; email: string }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string>();
  const [dead, setDead] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
      setError(`The Password must be ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters.`);
      return;
    }
    if (password !== confirmation) {
      setError("The Passwords don't match.");
      return;
    }
    setSubmitting(true);
    setError(undefined);
    const outcome = await submitResetLink({ token, password });
    if (outcome.ok) {
      await signedInAs(queryClient).catch(() => false);
      await navigate({ to: "/", replace: true });
      return;
    }
    setSubmitting(false);
    if (outcome.reason === "dead_link") setDead(true);
    else if (outcome.reason === "invalid_request") setError("Check the Password.");
    else setError(linkFailureMessage(outcome));
  };

  if (dead) return <DeadLink />;
  return (
    <form className="flex flex-col gap-4" onSubmit={(event) => void onSubmit(event)}>
      <p className="text-sm">
        For <span className="font-medium [overflow-wrap:anywhere]">{email}</span>
      </p>
      {/* For password managers: whose Password this is. */}
      <input type="email" autoComplete="username" hidden readOnly value={email} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">New password</Label>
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
        {submitting ? "Setting…" : "Set Password"}
      </Button>
    </form>
  );
}
