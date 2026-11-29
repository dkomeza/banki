import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { copyText } from "@/components/admin/prototype-data";
import { PILL } from "@/components/settings/parts";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// PROTOTYPE (BAN-118): a link just made, in full, with Copy beside it.

export function LinkBox({
  url,
  label,
  className,
}: {
  url: string;
  label: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={cn("flex flex-col gap-2 sm:flex-row sm:items-center", className)}>
      <input
        readOnly
        aria-label={label}
        value={url}
        onFocus={(event) => event.currentTarget.select()}
        className="h-12 min-w-0 flex-1 rounded-xl border border-input bg-background px-4 font-mono text-[0.85rem] text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring focus-visible:outline-solid lg:h-10 dark:bg-input/20"
      />
      <Button
        size="lg"
        className={cn(PILL, "shrink-0")}
        onClick={() => {
          void copyText(url).then((ok) => {
            if (ok) setCopied(true);
          });
        }}
      >
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        {copied ? "Copied" : "Copy link"}
      </Button>
    </div>
  );
}
