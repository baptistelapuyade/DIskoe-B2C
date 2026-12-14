import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { NotMineScreen } from "@/components/home/not-mine-screen";
import { requireOwner } from "@/lib/auth/server";
import { t } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { loadPreparedProfile } from "@/lib/profile/prepared";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return {
    title: `${t(lang, "Z40.notMine.title")} – DISKOE`,
    robots: { index: false, follow: false },
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// "Das ist nicht dein Projekt?" (Figma ORG-102a to c). Reached from the
// invitation page (ORG-102) while the prepared profile waits for the owner.
// Without such a profile there is nothing to answer: back to the start page.
export default async function NotMinePage({
  params,
}: {
  params: Promise<{ profileId: string }>;
}) {
  const { profileId } = await params;

  if (!UUID.test(profileId)) {
    notFound();
  }

  const access = await requireOwner(
    `/organizer/prepared/${profileId}/not-mine`,
  );
  const lang = await getLang();
  const prepared = await loadPreparedProfile(
    await createClient(),
    access.profiles
      .map((profile) => profile.id)
      .filter((id) => id === profileId),
  );

  if (!prepared) {
    redirect("/organizer");
  }

  return (
    <NotMineScreen
      lang={lang}
      profileId={prepared.profileId}
      name={prepared.name}
    />
  );
}
