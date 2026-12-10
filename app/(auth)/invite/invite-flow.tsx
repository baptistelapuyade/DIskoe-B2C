"use client";

import { useEffect, useState } from "react";

import { readInviteToken } from "@/lib/auth/invite-token";
import { t, type Lang } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/browser";

import { SignInFlow } from "../login/sign-in-flow";

// undefined = still asking, null = no usable invitation, string = profile name.
type Preview = string | null | undefined;

async function askForName(token: string): Promise<string | null> {
  try {
    const { data, error } = await createClient().rpc("invitation_preview", {
      p_token: token,
    });

    return error || typeof data !== "string" || data === "" ? null : data;
  } catch {
    return null;
  }
}

// ORG-101. Without a valid, open, unexpired link this is the normal sign-in,
// with no error text that would say why (the caller cannot tell the cases
// apart, and the link grants nothing anyway).
export function InviteFlow({ lang }: { lang: Lang }) {
  const [name, setName] = useState<Preview>(undefined);

  useEffect(() => {
    let current = true;

    // Read the link now and whenever only the part after "#" changes (the
    // same page opened with another link does not reload).
    function read() {
      const token = readInviteToken(window.location.hash);
      if (!token) {
        setName(null);
        return;
      }

      setName(undefined);
      askForName(token).then((result) => {
        if (current && readInviteToken(window.location.hash) === token) {
          setName(result);
        }
      });
    }

    read();
    window.addEventListener("hashchange", read);

    return () => {
      current = false;
      window.removeEventListener("hashchange", read);
    };
  }, []);

  if (name === undefined) {
    // Same height as the header, so nothing jumps when the name arrives.
    return (
      <div aria-busy="true" className="flex flex-col gap-3">
        <div className="bg-accent h-4 w-20 rounded" />
        <div className="bg-accent h-[76px] w-full rounded" />
        <div className="bg-accent h-[72px] w-full rounded" />
      </div>
    );
  }

  return (
    <SignInFlow
      lang={lang}
      next="/organizer"
      linkExpired={false}
      intro={
        name
          ? {
              eyebrow: t(lang, "Z40.invite.eyebrow"),
              title: t(lang, "Z40.invite.title", { name }),
              lead: t(lang, "Z40.invite.lead"),
            }
          : undefined
      }
    />
  );
}
