import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/db/types";

type Client = SupabaseClient<Database>;

// Prepared profiles (FDB-07). The founder area is German only.

export type AssignmentStatus = "pending" | "claimed" | "accepted" | "declined";

export type AssignmentRow = {
  profileId: string;
  profileName: string;
  // Shortened: the founder never sees a full address in a list.
  maskedEmail: string;
  assignedAt: string;
  status: AssignmentStatus;
};

// renewal: the profile waits for its first sign-in and is assigned again to
// get a new link (or a corrected address); the old link stops working.
export type AssignableProfile = {
  id: string;
  name: string;
  renewal?: true;
};

// "hi***@areale.example": two characters of the local part, or one when the
// part is short, so that a short address is not shown in full.
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");

  if (at < 1) {
    return "***";
  }

  const local = email.slice(0, at);
  const keep = local.length >= 4 ? 2 : 1;

  return `${local.slice(0, keep)}***${email.slice(at)}`;
}

export function statusText(status: AssignmentStatus): {
  label: string;
  tone: "info" | "success" | "warning";
} {
  if (status === "pending") {
    return { label: "Noch nicht angemeldet", tone: "info" };
  }

  // The person answered "Das ist nicht mein Projekt" (ORG-102a): the profile is
  // back with the founder, who deletes the draft by hand (FDB-07d to f).
  if (status === "declined") {
    return { label: "Rückmeldung: nicht mein Projekt", tone: "warning" };
  }

  return { label: "Angemeldet", tone: "success" };
}

// "Do, 5.11." in Berlin time.
export function assignedOn(iso: string): string {
  return new Date(iso)
    .toLocaleDateString("de-DE", {
      weekday: "short",
      day: "numeric",
      month: "numeric",
      timeZone: "Europe/Berlin",
    })
    .replace(".,", ",");
}

function toStatus(value: string): AssignmentStatus | null {
  return value === "pending" ||
    value === "claimed" ||
    value === "accepted" ||
    value === "declined"
    ? value
    : null;
}

// Profiles of the founder that can be assigned: not yet taken over, not
// submitted or published, without an event and without an image. One that
// waits for its first sign-in is offered again (new link, corrected address).
// The database refuses the others as well; this keeps the list free of
// choices that cannot work.
export function pickAssignable(input: {
  profiles: {
    id: string;
    name: string | null;
    slug: string;
    publicationState: string;
    approved: boolean;
  }[];
  // Taken over by the organizer (claimed or accepted): never offered again.
  assignedIds: ReadonlySet<string>;
  // Assigned, nobody signed in yet.
  pendingIds?: ReadonlySet<string>;
  blockedIds: ReadonlySet<string>;
}): AssignableProfile[] {
  return input.profiles
    .filter(
      (profile) =>
        profile.publicationState === "private" &&
        !profile.approved &&
        !input.assignedIds.has(profile.id) &&
        !input.blockedIds.has(profile.id),
    )
    .map((profile) => ({
      id: profile.id,
      name: profile.name?.trim() || profile.slug,
      ...(input.pendingIds?.has(profile.id) ? { renewal: true as const } : {}),
    }));
}

export async function loadAssignableProfiles(
  supabase: Client,
): Promise<AssignableProfile[]> {
  const [mine, assigned] = await Promise.all([
    supabase
      .from("my_profiles")
      .select(
        "id, slug, publication_state, first_approved_revision_id, draft_name",
      )
      .order("slug"),
    supabase.from("profile_assignments").select("profile_id, status"),
  ]);

  if (mine.error || assigned.error) {
    throw new Error("Assignable profiles could not be read");
  }

  const ids = (mine.data ?? []).flatMap((row) => (row.id ? [row.id] : []));
  const [events, images] =
    ids.length === 0
      ? [
          { data: [], error: null },
          { data: [], error: null },
        ]
      : await Promise.all([
          supabase
            .from("events")
            .select("organizer_id")
            .in("organizer_id", ids),
          supabase
            .from("media_uses")
            .select("profile_id")
            .in("profile_id", ids),
        ]);

  if (events.error || images.error) {
    throw new Error("Assignable profiles could not be read");
  }

  const blocked = new Set<string>();
  for (const row of events.data ?? []) blocked.add(row.organizer_id);
  for (const row of images.data ?? []) {
    if (row.profile_id) blocked.add(row.profile_id);
  }

  return pickAssignable({
    profiles: (mine.data ?? []).flatMap((row) =>
      row.id && row.slug && row.publication_state
        ? [
            {
              id: row.id,
              name: row.draft_name,
              slug: row.slug,
              publicationState: row.publication_state,
              approved: row.first_approved_revision_id !== null,
            },
          ]
        : [],
    ),
    assignedIds: new Set(
      (assigned.data ?? [])
        .filter((row) => row.status !== "pending")
        .map((row) => row.profile_id),
    ),
    pendingIds: new Set(
      (assigned.data ?? [])
        .filter((row) => row.status === "pending")
        .map((row) => row.profile_id),
    ),
    blockedIds: blocked,
  });
}

export async function loadAssignments(
  supabase: Client,
): Promise<AssignmentRow[]> {
  const { data, error } = await supabase
    .from("profile_assignments")
    .select("profile_id, email, status, assigned_at")
    .order("assigned_at", { ascending: false });

  if (error) {
    throw new Error("Assignments could not be read");
  }

  const rows = data ?? [];
  if (rows.length === 0) {
    return [];
  }

  // The founder reads every profile and revision (RLS), also after the
  // takeover.
  const profiles = await supabase
    .from("profiles")
    .select("id, slug, draft_revision_id")
    .in(
      "id",
      rows.map((row) => row.profile_id),
    );

  if (profiles.error) {
    throw new Error("Assignments could not be read");
  }

  const revisionIds = (profiles.data ?? []).flatMap((row) =>
    row.draft_revision_id ? [row.draft_revision_id] : [],
  );
  const revisions =
    revisionIds.length === 0
      ? { data: [], error: null }
      : await supabase
          .from("profile_revisions")
          .select("id, name")
          .in("id", revisionIds);

  if (revisions.error) {
    throw new Error("Assignments could not be read");
  }

  const names = new Map(
    (revisions.data ?? []).map((row) => [row.id, row.name]),
  );
  const profileById = new Map(
    (profiles.data ?? []).map((row) => [
      row.id,
      (row.draft_revision_id
        ? names.get(row.draft_revision_id)
        : null
      )?.trim() || row.slug,
    ]),
  );

  return rows.flatMap((row) => {
    const status = toStatus(row.status);

    return status
      ? [
          {
            profileId: row.profile_id,
            profileName: profileById.get(row.profile_id) ?? "Profil",
            maskedEmail: maskEmail(row.email),
            assignedAt: row.assigned_at,
            status,
          },
        ]
      : [];
  });
}
