import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useId, useState } from "react";
import { FormError } from "@/components/auth-card";
import { FIELD, OUTLINE_PILL, PILL } from "@/components/settings/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Asks before a User and everything they own are removed. Remove is enabled
 * only once their Email is typed, ignoring case and spaces around it.
 */
export function RemoveUserDialog({
  email,
  onClose,
  onRemove,
}: {
  email: string;
  onClose: () => void;
  /** Removes them; answers a message when it didn't. */
  onRemove: () => Promise<string | undefined>;
}) {
  const [typed, setTyped] = useState("");
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string>();
  const id = useId();
  const matches = typed.trim().toLowerCase() === email.toLowerCase();
  return (
    <AlertDialog.Root
      open
      onOpenChange={(next) => {
        if (!next && !removing) onClose();
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-40 bg-foreground/30 backdrop-blur-[2px] transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none dark:bg-black/50" />
        <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-50 flex w-[min(28rem,calc(100vw-2.5rem))] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-[1.25rem] border bg-card p-6 text-card-foreground shadow-xl transition-[opacity,scale] data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 motion-reduce:transition-none">
          <AlertDialog.Title className="text-xl font-semibold tracking-tight">
            Remove this User?
          </AlertDialog.Title>
          <AlertDialog.Description className="text-[0.95rem] text-muted-foreground">
            <span className="font-medium text-foreground [overflow-wrap:anywhere]">{email}</span>{" "}
            and everything they own will be deleted: their folders, decks, cards, reviews, images
            and settings. They're signed out everywhere. This can't be undone.
          </AlertDialog.Description>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (!matches || removing) return;
              setRemoving(true);
              setError(undefined);
              void onRemove().then((message) => {
                setRemoving(false);
                setError(message);
              });
            }}
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor={id} className="text-sm font-medium">
                Type their Email to confirm
              </label>
              <Input
                id={id}
                type="email"
                autoComplete="off"
                spellCheck={false}
                placeholder={email}
                value={typed}
                readOnly={removing}
                onChange={(event) => setTyped(event.target.value)}
                className={FIELD}
              />
            </div>
            {error !== undefined && <FormError>{error}</FormError>}
            <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <AlertDialog.Close
                disabled={removing}
                render={<Button type="button" variant="outline" className={OUTLINE_PILL} />}
              >
                Cancel
              </AlertDialog.Close>
              <Button
                type="submit"
                className={cn(
                  PILL,
                  "bg-destructive text-primary-foreground hover:bg-destructive/85",
                )}
                disabled={!matches || removing}
              >
                {removing ? "Removing…" : "Remove User"}
              </Button>
            </div>
          </form>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
