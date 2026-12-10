import { LinkButton } from "@/components/ui/button";
import { Pill } from "@/components/ui/pill";
import { requireFounder } from "@/lib/auth/server";
import {
  assignedOn,
  loadAssignments,
  statusText,
} from "@/lib/profile/assignments";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// FDB-07a, reduced: the assignments only. The counts, the last sign-ins and
// the "nicht mein Projekt" replies come later.
export default async function AssignmentsPage() {
  await requireFounder("/internal/assignments");

  const supabase = await createClient();
  const rows = await loadAssignments(supabase);

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-[0.16em] uppercase">
          Intern · Anmeldungen
        </p>
        <h1 className="text-4xl font-bold tracking-tight">Anmeldungen</h1>
        <p className="text-muted-foreground">
          Welches Profil welcher Adresse zugeordnet ist und wer sich schon
          angemeldet hat. E-Mail-Adressen siehst du nur gekürzt.
        </p>
      </header>

      <div>
        <LinkButton href="/internal/assignments/new" variant="primary">
          Profil einem Login zuordnen
        </LinkButton>
      </div>

      <section
        aria-labelledby="assignments-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="assignments-heading" className="text-2xl font-medium">
          Zuordnungen
        </h2>

        {rows.length === 0 ? (
          <p>Noch keine Zuordnungen.</p>
        ) : (
          <div className="border-border overflow-x-auto rounded-lg border bg-white">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead>
                <tr className="border-border border-b">
                  <th scope="col" className="px-4 py-3 font-medium">
                    Profil
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Adresse
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Zugeordnet
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const status = statusText(row.status);

                  return (
                    <tr
                      key={row.profileId}
                      className="border-border border-b last:border-b-0"
                    >
                      <td className="px-4 py-3">{row.profileName}</td>
                      <td className="px-4 py-3">{row.maskedEmail}</td>
                      <td className="px-4 py-3">
                        {assignedOn(row.assignedAt)}
                      </td>
                      <td className="px-4 py-3">
                        <Pill tone={status.tone} dot={false}>
                          {status.label}
                        </Pill>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
