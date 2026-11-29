import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { PILL } from "@/components/settings/parts";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Puts `text` on the clipboard; says whether it could. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * A link just made, in full, with Copy beside it. The field selects the whole
 * link when focused, for copying by hand where the clipboard isn't allowed.
 */
export function LinkBox({ url, label }: { url: string; label: string }) {
  const [copied, setCopied] = useState<boolean>();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          readOnly
          aria-label={label}
          value={url}
          onFocus={(event) => event.currentTarget.select()}
          className="h-12 min-w-0 shrink-0 rounded-xl border border-input bg-background px-4 font-mono text-[0.85rem] text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring focus-visible:outline-solid sm:flex-1 sm:shrink lg:h-10 dark:bg-input/20"
        />
        <Button
          size="lg"
          className={cn(PILL, "shrink-0")}
          onClick={() => void copyText(url).then(setCopied)}
        >
          {copied === true ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied === true ? "Copied" : "Copy link"}
        </Button>
      </div>
      {copied === false && (
        <p className="text-sm text-muted-foreground" role="status">
          Couldn't copy it. Select the link and copy it yourself.
        </p>
      )}
    </div>
  );
}
