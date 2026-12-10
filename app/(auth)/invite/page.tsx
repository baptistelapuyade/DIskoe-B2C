import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/layout/auth-shell";
import { claimPreparedProfiles } from "@/lib/auth/claim";
import { getAccess } from "@/lib/auth/server";
import { t } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

import { InviteFlow } from "./invite-flow";

// Invitation before the sign-in (Figma ORG-101). The link is /invite#<token>:
// the token stays in the part of the address after "#", which never reaches
// this server, so nothing here can log it. The page script reads it and asks
// for the name of the prepared profile; the token grants nothing else.

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return {
    title: `${t(lang, "Z40.invite.eyebrow")} – DISKOE`,
    robots: { index: false, follow: false },
  };
}

export const dynamic = "force-dynamic";

export default async function InvitePage() {
  const lang = await getLang();

  // Someone who is already signed in has nothing to sign in for. A profile
  // that was assigned after the last sign-in is taken over now, so the link
  // works for an existing session too (claim_prepared_profile checks the
  // confirmed address itself).
  if ((await getAccess()).kind !== "anonymous") {
    await claimPreparedProfiles(await createClient());
    redirect("/organizer");
  }

  return (
    <AuthShell lang={lang} step={1}>
      <InviteFlow lang={lang} />
    </AuthShell>
  );
}
