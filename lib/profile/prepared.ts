import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/db/types";
import { loadProfileState, loadRevision } from "@/lib/profile/draft";

type Client = SupabaseClient<Database>;

// A profile the founder prepared that the signed-in person has taken over but
// not yet accepted (Figma ORG-102). Nothing here is confirmed by the person.
export type PreparedProfile = {
  profileId: string;
  name: string;
  shortIntro: string | null;
};

// The oldest taken-over profile that waits for "Profil prüfen und ergänzen".
// The owner reads the row of their own profile (RLS); the token hash and the
// account ids are not readable at all. Several prepared profiles for one
// address are shown one after the other, the oldest first.
export async function loadPreparedProfile(
  supabase: Client,
  profileIds: readonly string[],
): Promise<PreparedProfile | null> {
  if (profileIds.length === 0) {
    return null;
  }

  const { data, error } = await supabase
    .from("profile_assignments")
    .select("profile_id")
    .eq("status", "claimed")
    .in("profile_id", [...profileIds])
    .order("claimed_at", { ascending: true })
    .limit(1);

  if (error) {
    throw new Error("Assignment lookup failed");
  }

  const profileId = data?.[0]?.profile_id;

  if (!profileId) {
    return null;
  }

  const state = await loadProfileState(supabase, profileId);
  const revision = state?.draftRevisionId
    ? await loadRevision(supabase, state.draftRevisionId)
    : null;
  const name = revision?.name?.trim();

  if (!name) {
    return null;
  }

  return {
    profileId,
    name,
    shortIntro: revision?.shortIntro?.trim() || null,
  };
}

// The "not my project" mail link: to DISKOE, with the profile name in the
// subject. No other data, no address of the person (their mail program adds
// the sender itself).
export function notMineMailto(email: string, subject: string): string {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}
