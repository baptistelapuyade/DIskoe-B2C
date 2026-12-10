"use server";

import { redirect } from "next/navigation";

import { requireOwnedProfileId } from "@/lib/profile/load";
import { createClient } from "@/lib/supabase/server";

export type AcceptState = { status: "idle" } | { status: "failed" };

// "Profil prüfen und ergänzen" (Figma ORG-102): the owner accepts the
// prepared profile and goes on to the profile editor (ORG-04). The database
// checks again that the caller owns the profile and that it was taken over by
// them; a profile that is not theirs is a 404, like everywhere else.
export async function acceptPreparedProfile(
  _previous: AcceptState,
  formData: FormData,
): Promise<AcceptState> {
  const raw = formData.get("profileId");
  const profileId = await requireOwnedProfileId(
    typeof raw === "string" ? raw : "",
    "/organizer",
  );

  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_prepared_profile", {
    p_profile_id: profileId,
  });

  // DK003 = already accepted (a second tab, a double click): the way on is
  // the same, nothing is lost.
  if (error && error.code !== "DK003") {
    return { status: "failed" };
  }

  redirect(`/organizer/profiles/${profileId}/edit`);
}
