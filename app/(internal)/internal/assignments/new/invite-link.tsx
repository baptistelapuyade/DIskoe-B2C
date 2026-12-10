"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

// The invitation link of FDB-07c (internal area, German only). It is shown
// once, in a field that can be selected, with a button that copies it. The
// link only shows the profile name before the sign-in; it grants nothing.
export function InviteLink({ url }: { url: string }) {
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="invite-link" className="text-sm font-medium">
        Einladungslink
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="invite-link"
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
          className="border-border bg-background min-h-11 min-w-0 flex-1 rounded-lg border px-3 text-base"
        />
        <Button variant="outline" onClick={copy}>
          Link kopieren
        </Button>
      </div>
      <p role="status" className="text-muted-foreground min-h-5 text-sm">
        {copied === "done"
          ? "Kopiert."
          : copied === "failed"
            ? "Das Kopieren hat nicht geklappt. Markiere den Link und kopiere ihn von Hand."
            : "Den Link siehst du nur jetzt. Einen neuen erzeugst du, indem du das Profil noch einmal zuordnest."}
      </p>
    </div>
  );
}
