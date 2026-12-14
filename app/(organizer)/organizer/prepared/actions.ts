"use server";

import { redirect } from "next/navigation";

import { requireAccess } from "@/lib/auth/server";
import { requireOwnedProfileId } from "@/lib/profile/load";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AcceptState = { status: "idle" } | { status: "failed" };

export type DeclineState =
  { status: "idle" } | { status: "failed" } | { status: "done"; name: string };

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

// "Ja, das ist nicht mein Projekt" (Figma ORG-102a): the answer is stored in
// the database. The profile goes back to the founder, so the account of the
// person is not linked to it; the person keeps the sign-in. The database
// returns the draft name for the confirmation (ORG-102b), because the person
// no longer reads the profile afterwards. No mail is sent and nothing is
// redirected: a second click or a second tab ends in the same state.
export async function declinePreparedProfile(
  _previous: DeclineState,
  formData: FormData,
): Promise<DeclineState> {
  // Not requireOwnedProfileId: after the first answer the person no longer
  // owns the profile, and a second call must still end in "done". The
  // database decides who may decline.
  await requireAccess("/organizer");
  const raw = formData.get("profileId");
  const profileId = typeof raw === "string" ? raw : "";

  if (!UUID.test(profileId)) {
    return { status: "failed" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("decline_prepared_profile", {
    p_profile_id: profileId,
  });

  if (error || typeof data !== "string") {
    return { status: "failed" };
  }

  return { status: "done", name: data };
}
