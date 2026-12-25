# Welle 3 — Abweichungen zwischen Figma, Regeln und Code

**Stand:** 2026-12-25. Figma-Datei `4wtHBUljZkvFetSA9ZujjY`, nur gelesen. Gewicht: **hoch** = vor dem Bau klären, **mittel** = im Slice klären, **klein** = beim Bau mitnehmen. Alle Vorschläge sind offen, bis der Founder zustimmt.

## 1. Fehlende Frames

| Nr. | Gewicht | Was fehlt | Regel | Vorschlag |
|---|---|---|---|---|
| AB-01 | hoch | Seite mit Taste nach dem Klick in `MAIL-13`. Der Weg führt laut Flow-Karte direkt zu „Du folgst“ (`FOL-03a`, `3136:1262`) | UX-03, UX-17; UX-Review W3 „Link-Aufruf allein bestätigt nichts“ | Neuer Zustand „Folgen bestätigen“, auch für das Event-Abo |
| AB-02 | hoch | „Ready for dev“ für alle Frames der Welle | `AGENTS.md`, Figma-Regel | Nach Ergänzung der Frames in einem Durchgang setzen |
| AB-03 | hoch | Hinweis beim Veröffentlichen eines **neuen** Events, dass Follower morgen um 10:00 Uhr davon erfahren. `HNW-01` bis `03` zeigen nur Änderungen | UX-11, Q33 „Vor Veröffentlichung Versandfolge anzeigen“ | Ein Satz auf den gebauten Seiten zu `NACH-17`/`18` (Frames nur im alten Stil) und eine Zeile im Verlauf. Auch `LIV-01a`/`b` und `EIN-02` nennen Follower nicht |
| AB-04 | hoch | Zahlen für Organizer. Nur der Founder hat `FDB-11` (`3034:26718`) und Zahlen in `FDB-06b` | DIST-01 | Kleine Karte in `EVM-01a`, Abo-Zahl auf der Startseite (Entscheidung 7) |
| AB-05 | mittel | Bestätigungslink, dessen Abo nach 7 Tagen gelöscht ist. `FOL-03b` zeigt eine gekürzte Adresse, die es dann nicht mehr gibt | §3.6, DEL-01 | Zustand ohne Adresse, Taste führt zu `FOL-01a` |
| AB-06 | mittel | Mail beim Wiedereröffnen mit **demselben** Datum. `MAIL-08a` zeigt „Bisher“ und „Neu“, beides wäre gleich | UX-06, PP-08 | Variante „Findet statt“ |
| AB-07 | klein | Zurückgenommenes Event in der Merkliste | Delta v0.4 §4, UX-01 | Zeile „Nicht mehr verfügbar“ mit „Entfernen“ |
| AB-08 | klein | „Gemerkt“ in der Eventzeile des Profils (`PUB-06c`/`d`) | UX-02 | Wie `PUB-01p`, kein eigener Frame |

## 2. Figma gegen Regeln oder Figma gegen Figma

| Nr. | Gewicht | Befund | Kennung | Vorschlag |
|---|---|---|---|---|
| AB-09 | mittel | `MAIL-12` hat eigenen Text für Gäste und nur eine Sprache. Supabase kennt eine Vorlage für alle; sie ist heute zweisprachig und spricht vom Konto (`supabase/templates/magic_link.html`) | UX-17, C1 | Eine neutrale, zweisprachige Code-Mail. Eigene Mails je Sprache später über den Auth-Hook |
| AB-10 | hoch | `HNW-01d` (`3067:28429`): Ist der Sofort-Hinweis verbraucht, geht der nächste um 10:00 Uhr, auch wenn das Event vorher beginnt | UX-11, PP-08 | Entscheidung 2 |
| AB-11 | klein | `HNW-01e` (`3067:28888`): „Dein Hinweis geht morgen um 07:00 Uhr raus“, darunter bei gesetztem Häkchen „in etwa 15 Minuten“ | UX-17, C1 | Hilfetext in der Ruhezeit austauschen |
| AB-12 | mittel | Kein Weg, den Besucherzugang zu löschen. Delta v0.4 §11 beschreibt ihn als beschlossen | E1, Delta v0.4 §11 | Alpha: Satz mit Kontakt in `GST-01a`, Löschung durch den Founder |
| AB-13 | klein | „12 Follower“ (`EVV-04a`/`b`, `05b`, `06b`, `EVA-02`), „12 Gäste folgen deinem Profil“ (`EVB-03a`, `EVV-01`) und „12 Adressen“ (`HNW`) für dieselbe Zahl | C1, W3-06 | Überall „12 Adressen“ |
| AB-14 | mittel | `PUB-06a` zeigt den Profilstil der Welle 6 mit „Merken“ und „Teilen“ je Event. Gebaut ist der schlichte Stil; die ganze Eventzeile ist ein Link (`profile-view.tsx`), Tasten darin sind nicht zulässig | UX-20, D2 | Follow-Bereich und „Merken“ im gebauten Stil ergänzen, Zeile aufteilen; Gestaltung bleibt Welle 6 |
| AB-15 | klein | Der Katalog hinkt nach: `MAIL-08c` verspricht noch einen neuen Hinweis, `MAIL-12` sagt „kurze Zeit“, `MF-FOLLOW` „Nicht mehr folgen“, `MAIL-13b` „erhalten“ statt „abonnieren“. Figma ist seit 14.12. angepasst | C5 | Katalog vor dem Bau angleichen, beide Sprachen |
| AB-16 | klein | `MRK-03b`/`c` sagen „Das kann einen Moment dauern“, `03a`/`d` haben den Spam-Hinweis | C1, W3-01 | Angleichen |
| AB-17 | mittel | „Folgen“ steht im Kopf von `PUB-06a` und als Formular am Seitenende | UX-16 | Taste im Kopf springt zum Formular, ein Weg statt zwei |

## 3. Regeln gegen Regeln

| Nr. | Gewicht | Befund | Vorschlag |
|---|---|---|---|
| AB-18 | hoch | Empfänger von Änderungen: Q33 „damalige Empfänger“ gegen Review W3-06 „Follower plus Event-Abonnenten“ und den Einwilligungstext | Entscheidung 3 |
| AB-19 | mittel | v0.3 §10 „Absage sofort versandbereit“ gegen 09.11. „10:00 Uhr oder sofort wählen“ | 09.11. gilt (neuer), v0.3 mit Verweis versehen |
| AB-20 | hoch | Token nie in geloggten URLs (`AGENTS.md`) gegen Ein-Klick-Abmeldung nach RFC 8058 | Entscheidung 4 |
| AB-21 | mittel | Abmeldetoken „nur als Hash“ gegen „Link in jeder Mail“ | Ableiten statt speichern (`VERSAND.md` §2) |
| AB-32 | hoch | Wiedereröffnen: `EVV-06a` (`3061:29421`) verspricht einen Hinweis, W3-05 ließ das offen und strich den Satz in `MAIL-08c` | Hinweis senden (Entscheidung 3) |
| AB-22 | klein | Matrix: „Es gibt keine Neuschätzung der Stunden“ (11.11.) gegen den Auftrag vom 25.12. | Der neue Auftrag gilt; Matrix nach Freigabe nachziehen |

## 4. Code gegen Welle 3

| Nr. | Gewicht | Befund | Beleg | Vorschlag |
|---|---|---|---|---|
| AB-23 | hoch | SMTP über Port 587 läuft in Edge Functions nicht | `lib/mail/send.ts`, `docs/runbooks/system-mails.md` | SES-API |
| AB-24 | hoch | Die gespeicherte Mailkennung ist die des Mailprogramms, nicht die von SES. Bounces ließen sich damit nicht zuordnen | `lib/mail/send.ts` (`info.messageId`) | Kennung aus der API-Antwort, dazu eigene Lieferungskennung |
| AB-25 | hoch | Hängender Versand wird nach fünf Minuten wiederholt, P33 verbietet das | `claim_profile_mail` | Neuer Ablauf mit „ungeklärt“; der alte bleibt für Organizer-Mails |
| AB-26 | mittel | Anmeldung führt immer in den Organizer-Bereich | `lib/auth/guards.ts`, `app/auth/callback/route.ts` | `/me` als zweites erlaubtes Ziel |
| AB-27 | mittel | „Direkt öffnen“ in der Code-Mail klappt nur im selben Browser (PKCE) | `docs/runbooks/supabase-auth-setup.md` | Code bleibt der Hauptweg, Fehlerseite erklärt es |
| AB-28 | mittel | Edge Functions fehlen in der CI | `.github/workflows/ci.yml` (`SUPABASE_START_EXCLUDE`) | Eigene Testgruppe |
| AB-29 | klein | Mailvorlagen sind deutsch, sprechen Organizer an und haben keine englische Fassung | `lib/mail/templates.ts` | Neue Vorlagen für Gäste, zweisprachig aus dem Katalog |
| AB-30 | klein | „Abgemeldet“ führt zum Organizer-Login | `app/signed-out/page.tsx` | Gäste bekommen `GST-01h` |
| AB-31 | klein | Datenschutz und Impressum sind Platzhalter, der Einwilligungstext verlinkt darauf | `lib/legal/texts.ts` | Vor dem Gate, spätestens vor der Öffnung |

## 5. Geprüft, keine Abweichung

- Codegültigkeit: Figma `MAIL-12` nennt 10 Minuten, `supabase/config.toml` setzt 600 Sekunden, das Runbook nennt denselben Wert für Dev. Der Wert im Dashboard ist nicht geprüft.
- Bestätigungslink 48 Stunden, drei Mails je Adresse und Stunde: Frames und Entscheidung vom 10.11. stimmen überein.
- Einwilligung ohne vorangekreuztes Häkchen, Zweck vor der Eingabe, Datenschutz-Link im Satz (`FOL-01a`, `FOL-11`).
- „Zum Kalender“ fehlt richtig bei abgesagt, Termin offen und vorbei (`PUB-01b`, `c`, `e`, `k`, `l`).
