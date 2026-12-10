"use client";

import { useActionState, useState } from "react";

import { Button, LinkButton } from "@/components/ui/button";
import { Field, SelectWrap, selectClass } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { LongWaitHint } from "@/components/ui/long-wait-hint";
import { Notice } from "@/components/ui/notice";
import { t } from "@/lib/i18n";
import type { AssignableProfile } from "@/lib/profile/assignments";

import { InviteLink } from "./invite-link";

import { assignProfile, type AssignState } from "../actions";

const initial: AssignState = { status: "idle" };

function Eyebrow() {
  return (
    <p className="text-sm font-medium tracking-[0.16em] uppercase">
      Intern · Anmeldungen · Zuordnen
    </p>
  );
}

// FDB-07b (form) and FDB-07c (assigned). The result replaces the form on the
// same page, so the address is never part of a URL.
export function AssignPanel({ profiles }: { profiles: AssignableProfile[] }) {
  const [state, formAction, pending] = useActionState(assignProfile, initial);
  // Controlled, so that an error keeps what was entered (the form is reset
  // after every action).
  const [profileId, setProfileId] = useState("");
  const [email, setEmail] = useState("");

  if (state.status === "assigned") {
    return (
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <Eyebrow />
          <h1 className="text-4xl font-bold tracking-tight">Zugeordnet</h1>
        </header>
        <Notice
          tone="success"
          title={`${state.profileName} ist ${state.maskedEmail} zugeordnet.`}
        >
          Es ging keine Mail raus. Schick dem Organizer den Link unten selbst.
          Er meldet sich mit genau dieser Adresse an und sieht sein Profil.
        </Notice>
        <InviteLink url={state.inviteUrl} />
        <div>
          <LinkButton href="/internal/assignments" variant="primary">
            Zur Anmeldeliste
          </LinkButton>
        </div>
      </div>
    );
  }

  const error = state.status === "error" ? state : null;

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      <header className="flex flex-col gap-2">
        <Eyebrow />
        <h1 className="text-4xl font-bold tracking-tight">
          Profil einem Login zuordnen
        </h1>
        <p className="text-muted-foreground">
          Nur wer zugeordnet ist, kann sich anmelden und das Profil bearbeiten.
        </p>
      </header>

      {error?.field === "form" ? (
        <Notice tone="error" title={error.message} />
      ) : null}

      {profiles.length === 0 ? (
        <Notice tone="info" title="Kein Profil zum Zuordnen.">
          Bereite zuerst ein Profil vor. Ein Profil mit Bild, Event oder
          Einreichung lässt sich nicht zuordnen.
        </Notice>
      ) : (
        <>
          <Field
            id="profileId"
            label="Profil"
            large
            error={error?.field === "profile" ? error.message : undefined}
          >
            {(props) => (
              <SelectWrap>
                <select
                  {...props}
                  name="profileId"
                  value={profileId}
                  onChange={(event) => setProfileId(event.target.value)}
                  required
                  className={`${selectClass} min-h-11 text-base`}
                >
                  <option value="" disabled>
                    Profil wählen
                  </option>
                  {profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.renewal
                        ? `${profile.name} · wartet auf Anmeldung (neuer Link)`
                        : profile.name}
                    </option>
                  ))}
                </select>
              </SelectWrap>
            )}
          </Field>

          <Field
            id="email"
            label="E-Mail-Adresse des Organizers"
            large
            hint="An diese Adresse geht der Anmeldecode."
            error={error?.field === "email" ? error.message : undefined}
          >
            {(props) => (
              <Input
                {...props}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="off"
                placeholder="name@beispiel.de"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            )}
          </Field>

          <div className="flex flex-wrap gap-3">
            <Button type="submit" loading={pending}>
              {pending ? "Ordnet zu …" : "Zuordnen"}
            </Button>
            {pending ? (
              <Button variant="outline" disabled>
                Abbrechen
              </Button>
            ) : (
              <LinkButton href="/internal/assignments" variant="outline">
                Abbrechen
              </LinkButton>
            )}
          </div>
          <LongWaitHint active={pending} text={t("de", "Z38.longwait.line")} />
        </>
      )}
    </form>
  );
}
