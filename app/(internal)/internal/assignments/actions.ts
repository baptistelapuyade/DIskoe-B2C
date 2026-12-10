"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { normalizeEmail } from "@/lib/auth/input";
import { inviteUrl } from "@/lib/auth/invite-token";
import { getRequestOrigin } from "@/lib/auth/origin";
import { requireFounder } from "@/lib/auth/server";
import { maskEmail } from "@/lib/profile/assignments";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// State of the assignment form (FDB-07b/c, internal area, German only). It
// carries the entered values back after an error (nothing is lost) and, after
// success, only the shortened address: the full address never travels back and
// never appears in a URL. The invitation link (with the token after "#") is
// returned once, to the founder who copies it; it is never stored or logged.
export type AssignState =
  | { status: "idle" }
  | {
      status: "error";
      field: "profile" | "email" | "form";
      message: string;
      profileId: string;
      email: string;
    }
  | {
      status: "assigned";
      profileName: string;
      maskedEmail: string;
      inviteUrl: string;
    };

export async function assignProfile(
  _previous: AssignState,
  formData: FormData,
): Promise<AssignState> {
  await requireFounder("/internal/assignments/new");

  const profileId = String(formData.get("profileId") ?? "");
  const rawEmail = formData.get("email");
  const typed = typeof rawEmail === "string" ? rawEmail : "";
  const email = normalizeEmail(rawEmail);
  const back = { status: "error", profileId, email: typed } as const;

  if (!UUID.test(profileId)) {
    return { ...back, field: "profile", message: "Wähle ein Profil." };
  }

  if (!email) {
    return {
      ...back,
      field: "email",
      message: "Das ist keine vollständige E-Mail-Adresse. Prüfe sie.",
    };
  }

  const supabase = await createClient();
  const { data: token, error } = await supabase.rpc("assign_profile_to_email", {
    p_profile_id: profileId,
    p_email: email,
  });

  if (error) {
    switch (error.code) {
      case "22023":
        return {
          ...back,
          field: "email",
          message: "Das ist keine vollständige E-Mail-Adresse. Prüfe sie.",
        };
      case "DK003":
        return {
          ...back,
          field: "profile",
          message:
            "Dieses Profil lässt sich nicht zuordnen: Es hat schon ein Bild, ein Event oder wurde eingereicht.",
        };
      case "42501":
      case "P0002":
        return {
          ...back,
          field: "profile",
          message: "Dieses Profil kannst du nicht zuordnen.",
        };
      default:
        return {
          ...back,
          field: "form",
          message:
            "Das hat leider nicht geklappt. Bitte versuche es noch einmal.",
        };
    }
  }

  if (typeof token !== "string" || token === "") {
    return {
      ...back,
      field: "form",
      message: "Das hat leider nicht geklappt. Bitte versuche es noch einmal.",
    };
  }

  const { data } = await supabase
    .from("my_profiles")
    .select("slug, draft_name")
    .eq("id", profileId)
    .maybeSingle();

  revalidatePath("/internal/assignments");

  return {
    status: "assigned",
    profileName: data?.draft_name?.trim() || data?.slug || "Das Profil",
    maskedEmail: maskEmail(email),
    inviteUrl: inviteUrl(getRequestOrigin(await headers()), token),
  };
}
