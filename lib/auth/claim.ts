import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

// After a successful sign-in the person takes over every prepared profile that
// was assigned to the confirmed address of the account (FDB-07, ORG-102). The
// database decides: the address is read from the account, never from the
// request, and without a pending assignment nothing happens.
//
// A failure here never blocks the sign-in: the person is signed in either way
// and the takeover happens at the next sign-in. Nothing is logged because the
// call involves an e-mail address.
export async function claimPreparedProfiles(
  supabase: Pick<Client, "rpc">,
): Promise<number> {
  try {
    const { data, error } = await supabase.rpc("claim_prepared_profile");

    return error || typeof data !== "number" ? 0 : data;
  } catch {
    return 0;
  }
}
