# DISKOE B2C V1 — Übergabestand

**Stand:** 2026-12-25 (Code-Stand: `main` vom 25.12.2026, PR #116)

Diese Datei ist die kurze Übergabe und bleibt unter 150 Zeilen. Das vollständige Protokoll bis 14.12.2026 mit allen Entscheidungen, Prüfungen und Begründungen steht unverändert in [`archive/STATUS-bis-2026-12-14.md`](archive/STATUS-bis-2026-12-14.md). Dort gezielt nach Datum, Screen-ID oder Stichwort suchen, nicht vollständig lesen.

## Ziel

Der Founder will den vollen Alpha-Umfang (Wellen 0 bis 6) behalten und strebt den Launch im Januar 2027 an; der Termin wird nicht erzwungen („Wir brauchen so lange wie wir brauchen“, 25.12.2026). Das Produktions-Deployment braucht weiterhin eine eigene Freigabe (`AGENTS.md`, Alpha-Öffnung).

## Stand der Wellen

Inhalt je Welle: [`startpaket/08-alpha-matrix.md`](startpaket/08-alpha-matrix.md). Die Spalte „Code-Stand“ dort ist vom 05.11.2026; bei Abweichung gilt diese Tabelle.

| Welle | Stand |
| --- | --- |
| 0 Vorbereitung | Teilweise. DMARC gesetzt (nur Beobachtung), SES im Produktionsmodus. Offen: Rechtstexte, Impressumsdaten, Produktionsumgebung |
| 1 Kernflow | Gebaut: Anmeldung, Profil, Event in Schritten, Einreichen, Prüfung, Rückfrage, Freigabe, Änderungen an live Profilen und Events, Verschieben, Absagen, Wiedereröffnen, Kopieren, Eventliste, öffentliche Seiten, Vorschau; Deutsch und Englisch |
| 2 KI-Erfassung und vorbereitete Seiten | Gebaut: Flyer und Text auslesen, Vorschläge je Schritt, Flyer als Eventbild, Zuordnen, Einladung, Übernehmen, „Das ist nicht mein Projekt“. **Gate offen:** Founder-Test von Hand mit echtem Flyer |
| 3 Publikum | Nur Design. UX-Review vom 14.12. in Figma eingearbeitet, noch nicht „Ready for dev“. Kein Code |
| 4 Plus-Reservierungstest | Nur Design (Entwurf). Kein Code |
| 5 Netzwerk | Nur Design (Entwurf). Kein Code, keine Tabellen für Venue, Artist oder Einladungen zwischen Profilen |
| 6 Profil-Editor und Gestaltung | Nur Design (Entwurf). Kein Code |

Aus dem Founder-Bereich sind Prüfungen und Zuordnungen gebaut. Dashboard, Sperren und Login-Adresse ändern sind freigegeben, aber nicht gebaut. **Sperren ist vor der Alpha-Öffnung Pflicht** (Archiv, 06.11.2026, 16:41).

## Nächste Schritte

1. Gate Welle 2: Founder testet mit einem echten Flyer auf der Vorschau.
2. Founder setzt die Frames von Welle 3 auf „Ready for dev“.
3. Founder prüft den Plan für Welle 3 samt Abweichungsliste und Neuschätzung der Wellen 3 bis 6: [`.planning/phases/05-publikum/PLAN.md`](../.planning/phases/05-publikum/PLAN.md) (Vorschlag, sieben Entscheidungen offen). Kein Bau vor der Freigabe.

## Offen beim Founder

- Impressumsdaten; Freigabe der Rechtstexte und der beiden Bestätigungstexte beim Einreichen. Bausteine: `docs/legal/datenschutz-entwurf.md`.
- Eigenes Produktionsprojekt (Supabase, Amplify) samt Backup und Freigabe.
- Plus-Schwelle und Erfolgskriterien der Alpha.
- `AUTH_ATTEMPT_PEPPER` in Amplify: prüfen, ob gesetzt, neu bauen, dann die Sperre nach fünf falschen Codes testen (PR #116).
- Reply-To der Anmeldemails (`login@` oder `hello@`): im Archiv zuletzt offen.
- Inhalt der Startseite `/` (heute Platzhalter).

## Geltende Arbeitswerte und Regeln, die nur im Protokoll stehen

Kurzfassung; bei Umsetzung den Eintrag im Archiv lesen.

- **Versandregel für Hinweise an Follower** (09.11.2026, 11:52): Sammelversand 10:00 Uhr Europe/Berlin, mehrere Änderungen werden ein Hinweis. Weniger als 24 Stunden vor dem bisherigen Beginn automatisch sofort nach 15 Minuten Puffer. Sonst kann der Organizer sofort senden; höchstens ein Sofort-Hinweis je Event in 24 Stunden. Nachtruhe 22:00 bis 07:00 Uhr, außer der Termin liegt davor. Zahlen sind Arbeitswerte. Hilfeseite für Organizer gehört zur Alpha.
- **Sperren** (06.11.2026): Profil sperren nimmt alle Events mit; Besucher sehen eine neutrale Seite; Organizer sieht den Grund in der App, bekommt eine Mail und kann mehrfach antworten. Sperrgründe: sechs Vorschläge im Eintrag vom selben Tag.
- **Live-Änderungen** (06.11.2026): Änderungen an live Profilen und Events gehen ohne erneute Prüfung live. Die Profiladresse ist nach der Freigabe fest.
- **Live-Events** werden nur abgesagt, nicht gelöscht; eine Absage wird durch einen neuen Termin aufgehoben.
- **Duplizieren** (09.11.2026): „Als neues Event kopieren“ ist gebaut, Arbeitsstand Free; endgültig mit der Plus-Runde.
- **Vorbereitete Profile** (10.12.2026): legt Claude auf Zuruf per SQL an; keine eigene Seite, nur für die Go-to-Market-Phase.
- **Zähler für falsche Anmeldecodes** (08.12.2026): Die Funktionen `auth_code_*` bleiben ohne Anmeldung aufrufbar. Restrisiko Tabellenwachstum, beobachten.

## Bekannte Lücken

- Ältere Formulare (Einreichen, Zurückziehen, Veröffentlichen, Absagen) zeigen den Ladezustand nach UX-27 noch nicht.
- Fünf von elf Bausteinen in „Mehr zum Abend“ fehlen (keine Frames).
- Die Anmeldemail ist zweisprachig in einer Mail; eine Mail in der Sprache der Person müsste die App selbst versenden.
- Echte Bildschirmleser wurden nicht getestet.
- Datenbank, nicht dringend: 9 RLS-Policies mit `auth.uid()` ohne `(select …)`, 24 Fremdschlüssel ohne Index.
- Die Migration `mail_failure_code` fehlt in der Migrationsliste von Dev, ihre Spalte ist dort vorhanden. Vor dem Aufbau der Produktion abgleichen.
- `.github/audit-allowlist.json` läuft am 31.01.2027 ab (zwei PostCSS-Funde in Next 15).

## Umgebung

- **Dev:** Supabase Frankfurt, Migrationen bis `decline_prepared_profile` angewendet. Enthält Testdaten, darunter „Testkollektiv Nebenraum“ (bleibt, Founder 10.12.2026).
- **Vorschau:** Amplify, Branch `main`, gegen Dev. Einrichtung: `docs/runbooks/amplify-preview.md`.
- **Typen:** `lib/db/types.ts` nach jeder Schemaänderung gegen Dev neu erzeugen; zwei Einträge vom 14.12. sind von Hand ergänzt.
- **Migrationen** erst nach Merge und ausdrücklichem „Ja“ des Founders auf Dev anwenden.

## Letzte Änderungen

Neueste zuerst, je Eintrag höchstens drei Zeilen. Details, Prüfungen und Abweichungen gehören in den Pull Request.

- 2026-12-25 (Claude): Plan Welle 3 und Neuschätzung der Wellen 3 bis 6 als Vorschlag (Draft-PR). Nur Doku; Figma und Dev nur gelesen.
- 2026-12-25 (Claude): Sicherheits- und Doku-Audit. PR #116 (gemergt): `AUTH_ATTEMPT_PEPPER` fehlte in `amplify.yml`, dazu Schutz-Header und `vite` 8.3.8. Diese Datei gekürzt, Protokoll archiviert, `.planning/` und `docs/PROJECT.md` angeglichen.
- 2026-12-14: PR #114 („Das ist nicht mein Projekt“) samt Migration auf Dev, PR #115 (schnellere CI), UX-Review Welle 3.

## Übergabeformat

Am Sessionende den Abschnitt zum Stand anpassen statt nur anzuhängen, einen Eintrag unter „Letzte Änderungen“ ergänzen und Einträge, die älter als etwa vier Wochen sind, nach `docs/archive/` verschieben. Entscheidungen des Founders, die weiter gelten, zuerst in die passende Fachdatei oder `AGENTS.md` übernehmen.
