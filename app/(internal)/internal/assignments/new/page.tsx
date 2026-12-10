import { requireFounder } from "@/lib/auth/server";
import { loadAssignableProfiles } from "@/lib/profile/assignments";
import { createClient } from "@/lib/supabase/server";

import { AssignPanel } from "./assign-panel";

export const dynamic = "force-dynamic";

export default async function AssignProfilePage() {
  await requireFounder("/internal/assignments/new");

  const supabase = await createClient();
  const profiles = await loadAssignableProfiles(supabase);

  return (
    <main className="mx-auto max-w-xl px-6 py-12">
      <AssignPanel profiles={profiles} />
    </main>
  );
}
