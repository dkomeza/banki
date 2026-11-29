import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useId, useState } from "react";
import { FIELD, OUTLINE_PILL, PILL } from "@/components/settings/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// PROTOTYPE (BAN-118): asks before a User and everything they own are
// removed. Remove is enabled only once their Email is typed.

export function RemoveUserDialog({
  email,
  open,
  onOpenChange,
  onRemove,
}: {
  email: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRemove: () => void;
}) {
  const [typed, setTyped] = useState("");
  const id = useId();
  const matches = typed.trim().toLowerCase() === email.toLowerCase();
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) setTyped("");
        onOpenChange(next);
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
              onChange={(event) => setTyped(event.target.value)}
              className={FIELD}
            />
          </div>
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialog.Close render={<Button variant="outline" className={OUTLINE_PILL} />}>
              Cancel
            </AlertDialog.Close>
            <Button
              className={cn(PILL, "bg-destructive text-primary-foreground hover:bg-destructive/85")}
              disabled={!matches}
              onClick={() => {
                setTyped("");
                onRemove();
              }}
            >
              Remove User
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
