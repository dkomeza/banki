import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { authClient } from "./auth-client";
import { dropDeckCardPromptSavers } from "./card-prompt";
import { dropDeckAnswerModeSavers } from "./deck-answer-mode";
import { dropDeckMacrosSavers } from "./deck-macros";
import { dropDeckRetentionSavers } from "./deck-retention";
import { dropSettingsSaver } from "./settings-store";
import { signOut } from "./sign-out";
import { forgetSignedInUser } from "./user-cache";

/**
 * Signs this browser out and goes to `/login`, or says it couldn't. Whoever
 * calls `signOut` shows that it is under way (the Account card's operation
 * lock, which also keeps it from overlapping a change). With `stay`, it stays
 * on the page instead: an Invite's or a Reset link's page, which shows its
 * form once signed out.
 */
export function useSignOut({ stay = false }: { stay?: boolean } = {}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);

  const attempt = async () => {
    setFailed(false);
    const ok = await signOut(
      () => authClient.signOut(),
      async () => {
        // The settings savers too, so the next sign-in starts clean.
        dropSettingsSaver(queryClient);
        dropDeckRetentionSavers(queryClient);
        dropDeckMacrosSavers(queryClient);
        dropDeckAnswerModeSavers(queryClient);
        dropDeckCardPromptSavers(queryClient);
        // Nothing of this User's stays for whoever signs in next in this tab.
        forgetSignedInUser(queryClient);
        if (!stay) await navigate({ to: "/login" });
      },
    );
    setFailed(!ok);
  };

  return { signOut: attempt, failed };
}
