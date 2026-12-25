# 10 — Flow-Karte (Stand 09.11.2026)

**Status:** Entwurf, vom Founder noch nicht abgenommen. Stand 09.11.2026 abends: Die fehlenden Screens aus der ersten Lückenliste sind gezeichnet (Zeilen mit **neu 09.11.**). Die Karte beschreibt, wie die Screens der „ENTWURF v2“-Sections in Figma (Seite 20) zusammenhängen. Sie ist aus Frame-Namen, Beschriftungen der Schaltflächen und den Entscheidungen in `docs/STATUS.md` abgeleitet, **nicht** aus Prototyp-Verknüpfungen (die v2-Frames haben keine). Alles mit **⚠** ist in Figma nicht gezeichnet oder aus der Beschriftung nur vermutet und wird im Review entschieden. Die Karte ist Arbeitsgrundlage für Planung und Bauen, kein Vertrag; bei Widerspruch gelten die Entscheidungen in `STATUS.md` und die Verträge (`README.md`, Quellenrangfolge).

**Figma-Seiten seit 10.11.2026 (Aufräumen, Founder-Freigabe 16:03):** Die Sections liegen nach Bereich auf Seite 20 (Flow 1 Block 1 bis 3), Seite 30 (Flow 2 A, B, C, E, G), Seite 50 (Founder-Bereich, H Konto-Sperre, Sperre) und Seite 60 (F13 Gäste). Wo unten noch „Seite 20“ steht, gilt die Seite des Datums der Zeile; die aktuelle Zuordnung steht in `03-screens-figma.md` („Sections nach Seite“). Knoten-IDs der Frames sind unverändert; geändert haben sich nur die IDs der fünf früheren Sammelrahmen (jetzt Sections).

## So liest du die Karte
- **Eine Zeile ist ein Screen in einem Zustand.** Die Knoten-ID ist die des Desktop-Frames; der Mobil-Frame hat denselben Namen mit „Mobil“ (Founder-Bereich: nur Desktop).
- **Aktionen:** `Beschriftung → Ziel`. „Zurück“ (Navigationszeile) führt zum vorherigen Screen oder Schritt und steht nur, wenn es davon abweicht. Fehlerzustände behalten die Eingaben; „Noch einmal versuchen“ wiederholt die Aktion.
- **Bestätigen statt Dialoge:** Sperren, Absagen, Verwerfen, Einreichen sind eigene Seiten mit Bestätigung (UX-Framework), keine Dialoge.
- **Welle** nach `08-alpha-matrix.md`: W1 Kernflow, W2 KI-Erfassung, W3 Publikum, W4 Plus-Reservierungstest, W5 Netzwerk, W6 Profil-Editor. Die Founder-Bereiche werden in der Reihenfolge der Wellen gebaut.
- **Folgen** nennt Mails, Protokolleinträge und Regeln, die an dem Übergang hängen. Mails an Organizer und Besucher nur im Rahmen der Freigaben in `AGENTS.md`; „vom Anbieter angenommen“ heißt nie „zugestellt“.
- **Externe Ziele** (nicht v2, bleiben wie in Figma Seite 40): Eventseite `PUB-01a` (2643:9417), abgesagt `PUB-01b`, vorbei `PUB-01e`, Veranstalterprofil `PUB-06a` (2632:7096), nicht verfügbar `PUB-SPR-01` (3035:23979, in der Section „Sperre“ auf Seite 50).

## Übergreifende Regeln für Übergänge
| Regel | Gilt für |
|---|---|
| **Zur Startseite** führt zur Organizer-Startseite im passenden Stand: Profil in Arbeit `ORG-103a`, Profil fertig ohne Event `103b`, bereit zum Einreichen `103c`, in Prüfung `103d`, Rückfrage `103e`, live `103f`, live mit Änderungen `103g`; seit 03.12. außerdem im Erstablauf Auslesen läuft `103h`, Ergebnis bereit `103i`, Auslesen nicht geklappt `103j`. | alle Organizer-Flows |
| **Später weitermachen** sichert den Entwurf und führt zur Startseite (Profil) bzw. `EVT-08` (Event). | Schrittfolgen Profil und Event |
| **Fehler beim Speichern oder Senden** bleibt auf dem Screen, Eingaben bleiben, „Noch einmal versuchen“. Es gibt nie einen stillen Verlust. | alle |
| **Antwortzustände** bleiben getrennt (`provided / unknown / not_applicable / skipped / unanswered`); ein unbekannter Preis wird nie „Frei“. | Event-Schritte, Eventseite |
| **Entwürfe sind nie öffentlich**; „teilen“ und „ansehen“ führen nur zu veröffentlichten Seiten. | Vorschau, Live |
| **Founder-Aktionen** haben Grund oder Bestätigung, einen Protokolleintrag und, wo Mail, eine Prüfung unmittelbar vor der Übergabe an SES (Abo, Stand, bisheriger Versand). | Founder-Bereich, Sperren |

---

## F1 · Zugang und Startseite (Block 1, W1)
Section „Flow 1 Block 1“ (2965:6020). ORG-01 und ORG-02 sind seit 09.11. in v2 gezeichnet (unteres Band der Section, Desktop und Mobil).

| Kennung | Knoten | Zustand | Aktionen → Ziel | Folgen |
|---|---|---|---|---|
| ORG-01 (neu 09.11.) | 3095:107 (Mobil 3095:122) | E-Mail eingeben | Code senden → `ORG-96`; Fehler → `ORG-95` | Anmeldecode per `MAIL-01` |
| ORG-95 | 2965:6022 | E-Mail ungültig | Code senden → `ORG-96` | Eingabe bleibt; Fehlertext „Das ist keine vollständige E-Mail-Adresse. Prüfe sie.“ (11.11.) |
| ORG-96 | 2966:6134 | Code wird gesendet | (Warten) → `ORG-02` | |
| ORG-02 (neu 09.11.) | 3095:136 (Mobil 3095:153) | Code eingeben | Anmelden → Startseite je Stand, oder `ORG-100` ohne Profil; falsch → `ORG-97` | Sitzung beginnt |
| ORG-01b (neu 10.11.) | 3113:32849 (Mobil 3113:33084) | Code senden fehlgeschlagen | Noch einmal versuchen → `ORG-96` | Muster M2/M3 |
| ORG-02b (neu 10.11., Vorschlag) | 3113:33228 (Mobil 3113:33400) | Zu viele falsche Codes | Neuen Code senden → `ORG-98`; Andere E-Mail-Adresse → `ORG-01` | zehn Minuten (Founder 10.11.); Sperrlogik im Code; Codefeld deaktiviert, kein „Zurück“ (11.11.) |
| ORG-97 | 2965:6380 | Code falsch oder abgelaufen | Anmelden → Startseite; Neuen Code senden → `ORG-98`; Andere E-Mail-Adresse → `ORG-01` | kein „Zurück“ (führt zum selben Ziel wie „Andere E-Mail-Adresse“, 11.11.) |
| ORG-98 | 2966:6588 | Neuer Code gesendet | wie `ORG-97` | neue `MAIL-01`; Wartezeit für den nächsten Code 60 Sekunden (Arbeitswert, 11.11.) |
| ORG-99 | 2966:7038 | Link abgelaufen | Neuen Code senden → `ORG-96` | Link aus `MAIL-01`; kein „Zurück“ (Einstieg aus der Mail); E-Mail-Feld nur vorbefüllt, wenn der Server die Adresse zum Link kennt, sonst leer (11.11.) |
| ORG-100 | 2966:7314 | Angemeldet, noch kein Profil | Profil anlegen → `ORG-52` | |
| ORG-101 | 2966:7498 | Einladung vor der Anmeldung | Code senden → `ORG-96`, danach `ORG-02` → `ORG-102` | Einladungsmail ist nicht freigegeben, der Founder schickt den Link selbst; E-Mail-Feld leer mit Platzhalter (die Einladung kennt die Adresse nicht, keine Adresse im Link; 11.11.). **Gebaut mit PR 3b (10.12.2026):** Route `/invite#<Token>` (Token im URL-Fragment, Name über `invitation_preview`); ohne gültigen Link die normale Anmeldung ohne Fehlertext; Texte Z40 |
| ORG-102 | 2965:6806 | Einladung: Entwurf übernehmen | Profil prüfen und ergänzen → `ORG-04` (Veranstalter) oder `ORG-07` (Venue); Das ist nicht mein Projekt → `ORG-102a` | Profil wird dem Login zugeordnet (`FDB-07`); „Quelle der Angaben“ kommt aus den Daten (kein Beispielvermerk, 11.11.). **Gebaut mit PR 3b (10.12.2026):** erscheint als Startseite des Organizers, solange die Zuordnung den Status `claimed` hat; „Quelle der Angaben“ ist ein fester Katalogtext (Z40); „Das ist nicht mein Projekt“ führt seit dem 14.12.2026 auf `ORG-102a` (vorher Mail-Link); Kurzvorstellung wird weggelassen, wenn leer; Texte Z40 |
| ORG-102a (neu 09.11.) | 3096:48599 (Mobil 3096:48635) | Nicht dein Projekt: bestätigen (Seite, kein Dialog) | Ja, das ist nicht mein Projekt → `ORG-102b`; Fehler → `ORG-102c`; Zurück zur Einladung → `ORG-102` | Rückmeldung an DISKOE; Protokolleintrag; DISKOE löscht den Entwurf (Vorschlag); Ton „wir“ statt „DISKOE“ (11.11.)**Gebaut am 14.12.2026 (PR `feat/prepared-not-mine`):** Seite `/organizer/prepared/<Profil>/not-mine`; Senden speichert die Antwort in der Datenbank (`decline_prepared_profile`: Zuordnung `declined`, Profil geht an den Founder zurück, Protokolleintrag `decline_profile`), keine Mail; `102b` und `102c` erscheinen auf derselben Seite. |
| ORG-102b (neu 09.11.) | 3096:48669 (Mobil 3096:48705) | Rückmeldung gesendet | Eigenes Profil anlegen → `ORG-52` | Zugang bleibt bestehen, Profil wird nicht verknüpft; „Abmelden“ nur in der Kopfzeile, kein zweiter Button (11.11.)**Gebaut:** „Eigenes Profil anlegen“ führt vorerst auf die Startseite ohne Profil (`ORG-100`), weil `ORG-52` nicht gebaut ist. |
| ORG-102c (neu 09.11.) | 3096:48739 (Mobil 3096:48775) | Senden fehlgeschlagen | Noch einmal versuchen → `ORG-102b`; Zurück zur Einladung | **Gebaut:** Fehlerzustand über der Buttonreihe, Abstand 32 px (Mobil 40 px) wie im Frame. |
| ORG-103a | 2966:7696 | Startseite: Profil in Arbeit | Angaben ergänzen → `ORG-04` | |
| ORG-103b | 2966:7908 | Profil fertig, erstes Event fehlt | Erstes Event anlegen → `EVT-00a`; Profil ansehen → `ORG-06` | |
| ORG-103c | 2966:8194 | Bereit zum Einreichen | Vorschau ansehen und einreichen → `EIN-01a` | |
| ORG-103d | 2966:8406 | In Prüfung | Eingereichtes ansehen → `PRF-02` (Ghost-Button, 11.11.) | **Entschieden (Founder 11.11., 16:27):** „Events“ in der Prüfung nur ansehen, Bearbeiten erst nach `PRF-03a` (Zurückziehen); Zustand „Events-Liste in Prüfung“ (ohne Bearbeiten-Aktionen) wird mit F6 (`EVL-01`, `EVM-01`) gezeichnet, nicht vorher |
| ORG-103e | 2966:8648 | Rückfrage von DISKOE | Angabe korrigieren → `RFG-01a`/`b` | |
| ORG-103f | 2965:7079 | Live | Profil teilen → `LIV-02`; Profil ansehen → `PUB-06a`; Weiteres Event anlegen → `EVT-00a` | |
| ORG-103g | 2966:8862 | Live, Änderungen bereit | Vorschau ansehen und veröffentlichen → `LPA-03a`; Profil ansehen → `PUB-06a` | |
| ORG-103h (neu 03.12.) | 3291:24145 (Mobil 3291:24161) | Startseite: Auslesen läuft (nach `EVT-00d`/`00d2`, Seite verlassen) | Button „Wird gelesen …“ im Ladezustand (deaktiviert, mit Spinner, keine Aktion); Profil ansehen → `ORG-06` | Auftrag im Hintergrund, das Ergebnis erscheint von selbst in `103i`; nach 90 Sekunden wechselt die Karte auf `ORG-103h2` (Text „Das dauert länger als gewöhnlich“, Button bleibt im Ladezustand, zweite Aktion „Event von Hand anlegen“ → `EVT-01a`); es gibt immer einen manuellen Ausweg; gilt nur, solange Flyer und Text unverändert sind |
| ORG-103h2 (neu 04.12.) | 3306:62445 (Mobil 3306:62461) | Startseite: Auslesen dauert länger (nach 90 Sekunden in `103h`) | Button „Wird gelesen …“ im Ladezustand (keine Aktion); Event von Hand anlegen → `EVT-01a` | Manueller Ausweg (Founder 04.12.): „Event von Hand anlegen“ **bricht den Auslese-Auftrag ab** (kein Ergebnis in `103i`, keine zwei Wege gleichzeitig, keine weiteren KI-Kosten); der Hinweistext sagt es vorher (`Z37.homestate.read.slow.hint`). Beim Bau: Abbruch und Anlegen in einer Aktion, Abbruch-Fehler blockiert das Anlegen nicht |
| ORG-103i (neu 03.12.) | 3291:24178 (Mobil 3291:24194) | Startseite: Ergebnis liegt bereit | Ergebnis ansehen → `EVT-00g`/`00h`; Profil ansehen → `ORG-06` | Vorschläge, nichts bestätigt |
| ORG-103j (neu 03.12.) | 3291:24211 (Mobil 3291:24227) | Startseite: Auslesen nicht geklappt | Noch einmal versuchen → `EVT-00d`; Event von Hand anlegen → `EVT-01a` | Material bleibt erhalten |

Die Aktionen der Startseite stehen in Block 1 in Karten; die Beschriftungen oben stammen aus der Vorgängerfassung (ORG-A+) und sind im Review zu bestätigen. **Einstiege (neu 09.11.):** Auf allen sieben Startseiten-Zuständen steht unter der Profilkarte die Karte „Dein Bereich“ mit Zeilen: **Events** → `EVL-01a` (ab `103c`), **Profil bearbeiten** → `LPA-01a` (nur `103f`, `103g`), **Preise und Warteliste** → `PLS-01a` (alle Zustände, bei vorhandenem Eintrag `PLS-01b`). Beschriftungen sind Vorschläge.

## F2 · Profil anlegen (Block 2a, W1; Venue-Verknüpfung W5)
Section „Flow 1 Block 2a“ (2993:9017). Adresse nach der Freigabe nicht mehr änderbar (Hinweis in `ORG-03a`, `ORG-07`).

| Kennung | Knoten | Zustand | Aktionen → Ziel | Folgen |
|---|---|---|---|---|
| ORG-52 | 2993:14049 | Profiltyp wählen | Veranstalter-Profil anlegen → `ORG-03a`; Venue-Profil anlegen → `ORG-07` | |
| ORG-03a | 2993:10593 | Angaben, leer | Weiter zum Profilbild → `ORG-05a` (Fehler: `03b`, Adressformat `03c`, Adresse reserviert `03d`); Weiteren Link hinzufügen (bis fünf Links); Später weitermachen → Startseite `103a` | Entwurf gesichert, privat |
| ORG-03b / c / d | 2993:11019 / 3024:20262 / 3024:20394 | Fehler / Adresse falsch / reserviert | wie `03a` | Adresse reserviert aus Reservierungsliste |
| ORG-04 | 2993:11533 | Angaben, ausgefüllt | Weiter zum Profilbild → `ORG-05a` | |
| ORG-05a | 2993:11959 | Profilbild leer | Datei wählen → `05b` → Ausschnitt `05e` → gewählt `05c`; Weiter zur Vorschau → `ORG-06`; Zurück zu den Angaben → `ORG-04` | JPG/PNG/WebP bis 5 MB, mind. 400 × 400 |
| ORG-05b–g | 2993:12185, 12556, 12798, 3000:12572, 3004:15345, 15779 | lädt / gewählt / Fehler / Ausschnitt wählen (− +, Ausschnitt übernehmen) / zu klein / Ausschnitt nicht gespeichert | je nach Zustand weiter zu `05c`, `05e` oder wieder `05a`; „Noch einmal versuchen“ bei `05g` | Bildbeschreibung freiwillig |
| ORG-06 | 2993:13810 | Vorschau Profil | Weiter zum ersten Event → `EVT-00a`; Profil ohne Event einreichen → `EIN-01c`; Seite in voller Größe ansehen → `VOR-01a`; Profil teilen → im Entwurf nicht klickbar (Entwürfe sind privat) | Follow in der Vorschau nicht klickbar |
| ORG-07 / 07b | 2996:9943 / 3024:20526 | Venue Schritt 1 / Adresse vergeben | Weiter zu Ort und Zugang → `ORG-08a` | |
| ORG-08a / b | 2996:10473 / 10831 | Venue Schritt 2 leer / Fehler | Weiter zum Titelbild → `ORG-09a` | |
| ORG-09a–d | 2996:11382, 11626, 3000:12838, 3004:16521 | Titelbild leer / gewählt / Bildmitte / zu klein | Weiter zur Vorschau → `ORG-10` | |
| ORG-10 | 2996:11868 | Venue Vorschau | Weiter zum ersten Event → `EVT-00a`; Profil ohne Event einreichen → `EIN-01c` | |

## F3 · Erstes Event anlegen (Block 2b, W1; Material und KI W2)
Section „Flow 1 Block 2b“ (3173:39715; bis 10.11. ein Frame mit der ID 3010:11350). Weiter-Buttons sind nie deaktiviert; fehlende Pflichtangaben prüft erst `EIN-01`.

| Kennung | Knoten | Zustand | Aktionen → Ziel | Folgen |
|---|---|---|---|---|
| EVT-00a | 3014:14796 | Start: Material oder von Hand | Flyer oder Text hinzufügen → `00b`; Von Hand anlegen → `EVT-01a`; Später weitermachen → Startseite | |
| EVT-00b / c | 3014:15170 / 15532 | Flyer und Text leer / ausgefüllt | Flyer oder Text auslesen → `00d`; Weiteres Bild hinzufügen (bis drei); Stattdessen von Hand eintragen → `EVT-01a` | Flyer an Google-Modell (Frankfurt), Hinweis zum Dienst |
| EVT-00d | 3013:14603 | Wird gelesen | Event von Hand anlegen → `EVT-01a` (bricht das Auslesen ab, 07.12.); Ergebnis → `00g`/`00h`; Fehler → `00e`/`00f` | |
| EVT-00e | 3013:14892 | Dienst nicht erreichbar | Noch einmal versuchen → `00d`; Event von Hand anlegen → `EVT-01a` (Beschriftung angeglichen 07.12.) | |
| EVT-00f | 3013:15238 | Nichts erkannt | Anderes Material wählen → `00b`; Event von Hand anlegen → `EVT-01a` (Beschriftung angeglichen 07.12.) | |
| EVT-00g / h | 3013:15586 / 3014:15912 | Ergebnis / Flyer und Text widersprechen sich | Angaben prüfen → `EVT-01d`; Flyer oder Text ändern → `00b` | Vorschläge sind nie bestätigt (kein Grün) |
| EVT-01a / b / c | 3010:11351 / 11815 / 12368 | Grundlagen leer / Fehler / ausgefüllt | Weiter zu Datum und Uhrzeit → `EVT-02a` | |
| EVT-01d | 3013:15981 | Grundlagen, Vorschläge aus Flyer | Passt so, weiter → `EVT-02d` | Bestätigung erst mit „Passt so“ |
| EVT-02a / b / c | 3010:12704 / 13210 / 13804 | Datum leer / Fehler / ausgefüllt | Weiter zum Ort → `EVT-03a` | UTC plus `Europe/Berlin` |
| EVT-02d | 3013:16509 | Datum, Vorschläge | Passt so, weiter zum Ort → `EVT-03d` (wenn die Auslese einen Ort liefert, sonst `EVT-03a`) | |
| EVT-03a / b | 3010:14310 / 14794 | Ort leer / Fehler | Weiter zu Preis und Zugang → `EVT-04a`/`b`/`c` je Auswahl | Venue-Verknüpfung erst W5 |
| EVT-03d (neu 09.12., Vorschlag) | 3323:517 (Mobil 3323:652) | Ort, Vorschläge aus Flyer | Passt so, weiter zu Preis und Zugang → `EVT-04a`/`b`/`c`/`e` je Auswahl; Später weitermachen → Startseite | Eine Gruppe „Ort“ (Name, Straße, Postleitzahl, Stadt) mit einer Pille „Vorschlag aus deinem Flyer“; Seitenspalte „Dein Flyer“ (Mobil eingeklappt) wie `EVT-02d`; aus `EVT-02d` und `EVT-03c` geklont. Die Pille verschwindet, sobald ein Feld der Gruppe geändert wird; „Später“ speichert nur geänderte Gruppen; leere Felder bleiben leer (UX-01). Quelle Text und Widerspruch Flyer/Text wie bei `01d2` und `02e` (nicht einzeln gezeichnet). **Gebaut mit PR 2d (09.12.2026).** Nach einer Änderung in der Gruppe verschwinden Pille und Hinweis und der Button heißt wieder „Weiter zu Preis und Zugang“ (wie bei `02d`/`04e`, nicht gezeichnet) |
| EVT-04a / b / c | 3010:15366 / 15810 / 16252 | Festpreis / Preisspanne / Preis unbekannt | Weiter zum Eventbild → `EVT-05a` | Geld in Cent; unbekannt ≠ „Frei“ |
| EVT-04d / e | 3010:16677 / 3013:17125 | Fehler / Vorschläge aus Flyer | wie `04a`; `04e`: Passt so, weiter zum Eventbild | |
| EVT-04f–n (neu 09.11.) | 3100:2, 273, 555, 765, 999, 1257, 1537, 1817, 2097 (je mit Mobil) | weitere Preisformen: `04f` Kostenlos, `04g` Ab-Preis, `04h` Spende, `04i` Mindestspende, `04j` Online-Anmeldung (Link zur Anmeldung), `04k` Online-Ticket ausverkauft, `04l` Pflichtgebühren bekannt, `04m` Pflichtgebühren unbekannt, `04n` Link ungültig | wie `04a`: Weiter zum Eventbild → `EVT-05a` | Kostenlos wird ausdrücklich gewählt (leer ≠ kostenlos); Gebühren „unbekannt“ ist keine Aussage „keine Gebühren“; Verfügbarkeit nur für Online-Ticket; Linkfehler bleibt auf dem Screen |
| EVT-05a / b / c | 3010:17209 / 17434 / 17673 | Eventbild leer / gewählt / Fehler | Weiter zur Atmosphäre → `EVT-06a` | Bild nicht zugeschnitten, Bildbeschreibung freiwillig |
| EVT-06a / b | 3010:17989 / 18278 | Atmosphäre keine / ausgewählt | Weiter zu den freiwilligen Angaben → `EVT-07` | zehn Atmosphärebegriffe |
| EVT-07 | 3010:18544 | Mehr zum Abend (freiwillig) | Format Club → `EVT-07m-a`, Vernissage → `EVT-07m-c`, Filmabend → `EVT-07m-d` (vorher `EVT-07b`/`c`/`d`, archiviert 10.11.); sonst Weiter zur Vorschau → `EIN-01a`; Überspringen → dasselbe | |
| EVT-07m-a (neu 09.11., Vorschlag) | 3109:31869 (Mobil 3109:33214) | Mehr zum Abend, modular: Club mit vorgeschlagenen Bausteinen | Weiteren Baustein wählen → `EVT-07m-b`; Weiter zur Vorschau / Überspringen → `EIN-01a` | ersetzt `EVT-07b`/`e`; Karten je Baustein, aufklappbar, Entfernen |
| EVT-07m-b (neu 09.11., Vorschlag) | 3109:32188 (Mobil 3109:33500) | Weitere Bausteine (Picker, nur vorgefertigte Bausteine) | Hinzufügen / Abbrechen → `EVT-07m-a` | Auswahl der noch nicht gewählten Bausteine |
| EVT-07m-c (neu 09.11., Vorschlag) | 3109:32379 (Mobil 3109:33680) | Vernissage, Pflichtbaustein „Besuchsmodus“ | wie `m-a` | ersetzt `EVT-07c`; Pflicht nicht entfernbar |
| EVT-07m-d (neu 09.11., Vorschlag) | 3109:32651 (Mobil 3109:33941) | Filmabend, Pflichtbaustein „Sprache und Untertitel“ fehlt | wie `m-a` | ersetzt `EVT-07d`; Fehlerhinweis, „Noch nicht bekannt“ erlaubt |
| EVT-07m-e (neu 09.11., Vorschlag) | 3109:33025 (Mobil 3109:34247) | Format ohne Vorschläge | Weiteren Baustein wählen → `EVT-07m-b` | leere Liste |
| ~~EVT-07b / c / d~~ (archiviert 10.11., Seite 90) | 3102:2 / 3102:979 / 3102:1633 (je mit Mobil) | Zusatzfragen je Format: Club (5 freiwillige Fragen) / Vernissage (Besuchsmodus Pflicht, Besuchsfenster, Zeitbedarf) / Filmabend (Sprache und Untertitel Pflicht, Gesamtdauer) | Weiter zur Vorschau → `EIN-01a`; Überspringen → dasselbe | ersetzt die 12 Einzelfragen-Screens von `ORG-C`; Pflichtfragen mit „Noch nicht bekannt“ erlaubt, Überspringen erfüllt sie nicht (prüft `EIN-01`) |
| ~~EVT-07e~~ (archiviert 10.11., Seite 90) | 3102:2307 (Mobil 3102:2735) | Club: „Teilweise stufenlos“ ohne Erklärung | wie `EVT-07b` | Ohne Erklärung bleibt die Frage offen |
| EVT-08 | 3010:19017 | Entwurf gesichert | Zum Entwurf → Schritt, an dem er stand (`EVT-01a` ff.); Zur Startseite → `103a`/`103b` | Entwurf privat, 90 Tage Inaktivität |
| EVT-09 | 3010:19342 | Speichern fehlgeschlagen (Serverfehler; gilt als Muster für alle Schritte) | Noch einmal versuchen → wiederholt; Später weitermachen → `EVT-09c` | |
| EVT-09a (neu 10.11.) | 3111:32643 (Mobil 3111:33387) | Speichert (Button „Speichert …“ gesperrt, Info-Hinweis) | Erfolg → nächster Schritt bzw. `EVT-08`; Fehler → `EVT-09`/`09b` | gilt als Muster für alle Schritte |
| EVT-09b (neu 10.11.) | 3111:33062 (Mobil 3111:33635) | Keine Verbindung (Warnhinweis, Eingaben bleiben) | Noch einmal versuchen → wiederholt; Später weitermachen → `EVT-09c` | |
| EVT-09c (neu 10.11., Vorschlag) | 3111:33192 (Mobil 3111:33723) | Ohne Sichern verlassen (Bestätigungsseite) | Zurück und noch einmal versuchen → Schritt; Trotzdem verlassen → Startseite | ehrlich: „nicht gesichert“, aber die Eingaben dieses Schritts bleiben in diesem Browser, bis der Organizer weitermacht oder sich abmeldet (Entscheidung 10.11., 11:10; der frühere Satz „gehen verloren“ entfällt) |
| EVT-00i / j (neu 10.11.) | 3113:33505 / 3113:33711 (Mobil 3113:33612 / 3113:33886) | Flyer oder Text: Datei nicht verwendbar / zu viele Bilder | wie `EVT-00b`/`c` | Muster M5; Grenzen 5 MB, drei Bilder |
| EVT-00a2 (neu 01.12.) | 3279:23090 (Mobil 3279:23146) | Start bei weiteren Events | wie `EVT-00a` | Fortschrittsleiste nur im Erstablauf (erstes Event); die Folgeschritte für weitere Events sind nicht einzeln gezeichnet, die Leiste entfällt dort beim Bau |
| EVT-00b2 (neu 01.12.) | 3279:23194 (Mobil 3279:23345) | Nichts angegeben, Hinweis „Es fehlt noch etwas“ | wie `EVT-00b` | Erstablauf, mit Fortschritt |
| EVT-00d2 (neu 01.12.) | 3279:23519 (Mobil 3279:23664) | Auslesen dauert länger | Event von Hand anlegen → `EVT-01a` (bricht das Auslesen ab, 07.12.); Seite verlassen erlaubt, das Auslesen läuft weiter, Ergebnis auf der Startseite | Auftrag im Hintergrund |
| EVT-00i2 (neu 01.12.) | 3279:23867 (Mobil 3279:23984) | Datei zu groß (getrennt von falschem Format) | wie `EVT-00b` | zwei Fehlertexte |
| EVT-00k (neu 01.12.) | Mobil 3279:24093 | Flyer als Vollbild neben den Vorschlägen | zurück zu `EVT-01d`/`02d`/`04e` | Flyer bleibt beim Prüfen erreichbar |
| EVT-00g2 (neu 03.12.) | 3290:24100 (Mobil 3290:24297) | Ergebnis, Quelle nur Text | wie `EVT-00g`: Angaben prüfen → `EVT-01d2`; Flyer oder Text ändern → `00b` | Muster für `text`; nur Karte „Dein Text“ |
| EVT-01d2 (neu 03.12.) | 3291:23747 (Mobil 3291:23865) | Grundlagen, Vorschläge aus Text | Passt so, weiter → `EVT-02d` | Muster für `text`; Pillen „Vorschlag aus deinem Text“ |
| EVT-04e2 (neu 03.12.) | 3290:23516 (Mobil 3290:23679) | Preis und Zugang, Währung unklar | wie `EVT-04e`; ohne gewählte Währung bleibt „Bitte prüfen“ | Betrag ohne Währung wird nie als Euro gezeigt (UX-01, B2) |
| EVT-04a2 ff. (neu 11.12.) | `04a2` 3337:24758 (Mobil 3343:24846), `04b2` 3343:24964 (3343:25089), `04d2` 3343:25205 (3343:25344), `04g2` 3343:25473 (3343:25601), `04i2` 3343:25719 (3343:25847), `04k2` 3343:25965 (3343:26105), `04l2` 3343:26234 (3343:26374), `04m2` 3343:26503 (3343:26643), `04n2` 3343:26772 (3343:26900) | Preis und Zugang mit Betrag und Währung | wie die Frames ohne `2`; ersetzen `04a`, `04b`, `04d`, `04g`, `04i`, `04k`, `04l`, `04m`, `04n` | Währung neben dem Betrag, „EUR (€)“ (Kurzform im geschlossenen Feld) vorbelegt und änderbar; bei der Preisspanne eine Währung unter Von/Bis; gebaut am 11.12. (PR `feat/price-currency`) |
| EVT-02e (neu 01.12.) | 3278:22868 (Mobil 3278:23067) | Widerspruch Flyer/Text beim Datum | Auswahl → Passt so → `EVT-03a` | Muster für Konflikte auch bei Preis und Ort (nicht gezeichnet) |
| EVT-03c (neu 10.11.) | 3113:35334 (Mobil 3113:35425) | Ort ausgefüllt | Weiter zu Preis und Zugang → `EVT-04a`/`b`/`c` | |
| EVT-05d / e / f (neu 10.11.) | 3113:34005 / 34306 / 34468 (Mobil 3113:34200 / 34391 / 34553) | Eventbild: lädt hoch / zu klein / falsches Format | wie `EVT-05a` | „zu klein“: 400 × 400 Pixel (Founder 10.11., bestätigt 11.11.: „sollte passen“; ein Hinweis „kann unscharf wirken“ unter ca. 800 px ist als spätere Option offen) |
| EVT-05g (neu 04.12.) | 3314:24463 (Mobil 3314:24534) | Eventbild leer, Flyer aus der Erfassung vorhanden | Als Eventbild verwenden → `EVT-05b` (Flyer wird sofort gesetzt, kein Zuschnitt); anderes Bild wählen → wie `EVT-05a`; Weiter zur Atmosphäre → `EVT-06a` | Founder 04.12. („Der Screen passt so“) und 07.12. (Button statt Häkchen, UX-28). Bei zwei oder drei Flyern eine Karte je Flyer untereinander (nicht einzeln gezeichnet); „zu klein“ wie `EVT-05e` an der Karte. **Gebaut mit PR 2c (08.12.2026).** Texte `Z25.image.flyer.*`. Offene spätere Option: Weiteren Flyer nach dem Wählen wechseln (heute nur über „Datei wählen“) |
| EVT-07m-g (neu 10.11., Vorschlag) | 3113:34630 (Mobil 3113:34944) | Feld in Baustein fehlerhaft | wie `EVT-07m-a` | Muster Feldfehler |
| EVT-07m-f (neu 10.11., Vorschlag) | 3111:33877 (Mobil 3111:34036) | Baustein entfernt, Rückgängig | Rückgängig → Karte kehrt zurück | Schutz vor Datenverlust beim Entfernen |
| EVT-07m-h (neu 10.11., Vorschlag) | 3179:22219 (Mobil 3179:22347) | Baustein Musik aufgeklappt: Musikalische Präzisierung, Breite Musikrichtungen (bis zu drei) | wie `EVT-07m-a`; Baustein entfernen mit Rückgängig wie `EVT-07m-f` | übernimmt die Felder aus `ORG-91`; Texte aus `ORG-91`, bis Z20 ff. Einzeltext; Auswahlansicht siehe `EVT-07m-i` |
| EVT-07m-i (neu 11.11., Vorschlag) | 3183:76551 (Mobil 3183:76729) | Musikrichtungen als geöffnete Mehrfachauswahl: Liste mit Häkchen (Elektronisch, Hip-Hop/Rap, Jazz, Soul/Funk/R&B, Rock/Punk, Pop, Klassik/Neue Musik, Folk/akustisch, Experimentelle Musik/Klangkunst), bis zu drei; Auswahl als Tags unter der Liste; bei drei Treffern sind die übrigen Zeilen ausgegraut | wie `EVT-07m-h` | Founder 11.11. („Mehrfachauswahl als Tags“); Feldtext „3 ausgewählt“ Einzeltext bis Z20 ff.; Liste aus Datenvertrag v0.3 (Musikrichtungen, Beschlossen). Tags ohne Entfernen-Kreuz: Abwählen nur in der Liste |
| EVT-07m-j (neu 11.11., Vorschlag) | 3183:76929 (Mobil 3183:77100) | Baustein „Beteiligte“ aufgeklappt: ein Mehrzeilenfeld (Name — Rolle, eine Person pro Zeile) | wie `EVT-07m-a` | Texte aus `ORG-91`; kein Hörbeispiel (11.11. gestrichen) |
| EVT-07m-k (neu 11.11., Vorschlag) | 3183:77213 (Mobil 3183:77336) | Baustein „Mitbringen und Teilnahme“ aufgeklappt: Feld „Weitere Teilnahmebedingungen“ (Platzhalter „Zum Beispiel: notwendiger Nachweis oder Begleitregel“) | wie `EVT-07m-a` | Texte aus `ORG-91`; Altersregel bleibt im Baustein „Einlass und Alter“ |

## F4 · Einreichen, Prüfung, Rückfrage, Live (Block 2c, W1)
Section „Flow 1 Block 2c“ (3173:39716; bis 10.11. Frame 3018:14952). Profil und erstes Event werden gemeinsam geprüft; Profil allein einreichen ist erlaubt.

**Stand Code (24.11., Slice 12):** `EVB-01a–c`, `02`, `03b`/`c`, `04a–c`, `05`, `06a/b` sind gebaut unter `/organizer/events/[id]/changes/…` (Live-Event bearbeiten, ohne Follower-Sätze; `EVB-03a` entfällt bis Welle 3). `EVM-01a`/`b` führen dorthin.

**Stand Code (07.12., Welle 2, PR 1, Branch `feat/w2-capture-ui`):** gebaut sind `EVT-00a`/`00a2` (Start, `/organizer/events/new`; mit offenem Auslesen zeigt dieselbe Route `00d`/`00d2`/`00e`/`00f`), `EVT-00b`/`00b2`/`00c`/`00i`/`00i2`/`00j` (Eingabe, `/organizer/events/new/material`) und `ORG-103h`/`103h2`/`103i`/`103j` (Startseite). Der manuelle Weg `EVT-01a` liegt unter `/organizer/events/new/manual`. Je Profil gibt es höchstens ein offenes Auslesen. Der Zustand „nichts gefunden“ nutzt auf der Startseite die Karte `103j` mit „Anderen Flyer oder Text wählen“ (Abweichung vom Frame, offen für den Founder). Bis PR 2 führt „Ergebnis ansehen“ auf eine Übergangsseite; `00g`/`00g2`/`00h`/`00k` und die Schritte mit Vorschlägen sind noch nicht gebaut.

**Stand Code (25.11., Slice 13):** `EVM-02a`/`b` sind gebaut unter `/organizer/events/[id]/copy` und `/copied`; Einstieg aus `EVM-01a` (Live) und `EVM-01f` (Vorbei). Die Kopie hat Datum, Beginn und Ende offen; „Datum setzen“ führt auf `/edit/time`. Mobil-Frames zu `EVM-02` fehlen in Figma.

**`EVB-01d` (25.11., nur Figma):** Verlassen-Abfrage „Ohne Speichern verlassen?“ gezeichnet in Abschnitt 3072:265 als Desktop (3264:6967) und Mobil (3264:7018), Klon von `LPA-01d`, Eyebrow „Event bearbeiten“; **nicht gebaut**, bis der Founder „Ready for dev“ setzt. `EVB-04c`: Satz korrigiert zu „Öffentlich ist weiter der bisherige Stand. Deine Änderungen sind gespeichert. Versuche es noch einmal.“ (Desktop und Mobil).

**Stand Code (20.11., Slice 8 Teil B):** `EIN-01a–e`, `EIN-02a–e`, `PRF-01a/b`, `PRF-02`, `PRF-03a–d` sind gebaut und hängen am Profil (`/organizer/profiles/[id]/submit`, `/submit/confirm`, `/status`, `/submitted`, `/withdraw`, `/withdrawn`). `EIN-01e` (Pflichtblock des Formats fehlt, Zeile „Mehr zum Abend“ mit „Fehlt“) ist als Lücke der Prüfliste gebaut. Die alten Event-Adressen `events/[id]/submit` und `/review` (In Prüfung) leiten auf diese Seiten um. `VOR-01a/b` ist gebaut (27.11.2026, `/organizer/profiles/[id]/preview/full` und `/organizer/events/[id]/preview`); „Vorschau der Seiten ansehen“ führt auf `VOR-01a`. Ein erstes Event, das nach der Freigabe des Profils angelegt wird, geht von selbst live.

| Kennung | Knoten | Zustand | Aktionen → Ziel | Folgen |
|---|---|---|---|---|
| EIN-01a | 3024:17561 | Prüfliste vollständig | Profil ändern → `ORG-04`; Event ändern → `EVT-01a`; Weiter zur Bestätigung → `EIN-02a`; Vorschau der Seiten ansehen → `VOR-01a` (Profil) und `VOR-01b` (Event) | |
| EIN-01b | 3024:18268 | Prüfliste mit Lücken (Badge „Fehlt“) | Profil/Event ändern; Atmosphäre ergänzen → `EVT-06a`; Nur das Profil einreichen → `EIN-01d` | |
| EIN-01c | 3018:16283 | Nur Profil (kein Event) | Profil ändern; Weiter zur Bestätigung → `EIN-02a`; Erstes Event anlegen → `EVT-00a` | |
| EIN-01d | 3024:18923 | Event nicht mitgeschickt | Profil ändern; Weiter zur Bestätigung → `EIN-02a` | |
| VOR-01a (neu 09.11.) | 3095:45904 (Mobil 3095:46270) | Vorschau Profil (privat) | Tab Event → `VOR-01b`; Zurück zur Prüfliste → `EIN-01x` bzw. Herkunft (`EVT-07`, `ORG-06`, `LPA-03a`) | Rahmen aus Hinweisleiste und Tabs um die echte Profilseite (`PUB-06a`); Follow, Teilen und Ticketlinks nicht klickbar; nur für den angemeldeten Organizer |
| VOR-01b (neu 09.11.) | 3095:46106 (Mobil 3095:46390) | Vorschau Event (privat) | Tab Profil → `VOR-01a`; Zurück → Herkunft | wie `VOR-01a`, um `PUB-01a` |
| EIN-02a / b / c | 3018:16738 / 16998 / 17238 | Bestätigung leer / ein Haken / beide | Zur Prüfung einreichen → `PRF-01a`/`b` (bei fehlenden Haken `EIN-02d`); Zurück zur Prüfliste → `EIN-01x` | zwei bewusste Bestätigungen; Eintrag in `publication_audit`; erscheint in `FND-01a` |
| EIN-02d / e | 3018:17482 / 17810 | Haken fehlen / Einreichen fehlgeschlagen | wie `02a`; `02e`: Noch einmal versuchen | |
| PRF-01a / b | 3020:15622 / 15898 | In Prüfung (Profil+Event / nur Profil) | Eingereichte Fassung ansehen → `PRF-02`; Einreichung zurückziehen → `PRF-03a`; `01b`: Erstes Event anlegen → `EVT-00a` | |
| PRF-02 | 3020:16224 | Eingereichte Fassung (privat) | Zurück zum Stand → `PRF-01`; Einreichung zurückziehen → `PRF-03a` | |
| PRF-03a | 3020:16731 | Zurückziehen bestätigen | Ja, zurückziehen → `PRF-03b`; Nein, in Prüfung lassen → `PRF-01`; Fehler → `03c`; schon entschieden → `03d` | Protokolleintrag |
| PRF-03b / c / d | 3020:17056 / 17452 / 17781 | erledigt / fehlgeschlagen / schon entschieden | `03b`: Profil bearbeiten → `ORG-04`, Event bearbeiten → `EVT-01a`, Zur Prüfliste → `EIN-01a`; `03d`: Zum Überblick → Startseite | |
| RFG-01a / b | 3021:16737 / 16973 | Rückfrage zum Event / Profil | Angabe korrigieren → `RFG-02a`; Eingereichte Fassung ansehen → `PRF-02` | Einstieg aus `MAIL-03` oder Startseite `103e` |
| RFG-02a / b | 3021:17209 / 17799 | Korrigieren (Ort) / Fehler | Weiter → `RFG-03a`; Zurück zur Rückfrage → `RFG-01` | |
| RFG-03a | 3021:18502 | Erneut einreichen | Erneut einreichen → `RFG-04` | zurück in `FND-01a` |
| RFG-04 | 3021:18732 | Erneut eingereicht | Eingereichte Fassung ansehen → `PRF-02` | |
| LIV-01a / b | 3021:18989 / 19365 | Live (Profil+Event / nur Profil) | Link kopieren → `LIV-02`/`03`; Profil ansehen → `PUB-06a`; Event ansehen → `PUB-01a`; Erstes Event anlegen (`01b`) → `EVT-00a` | `MAIL-02a`/`b` an den Organizer |
| LIV-02 / 03 | 3021:19669 / 20129 | Link kopiert / Kopieren fehlgeschlagen | wie `LIV-01`; `03`: Noch einmal kopieren | |
| ERR-01 … 05 | 3021:22158, 22274, 22390, 22574, 22758 | Sitzung abgelaufen / nicht gefunden / kein Zugriff / Serverfehler / abgemeldet | Neu anmelden, Wieder anmelden → `ORG-01`; Zur Startseite; Mit anderer Adresse anmelden → `ORG-01`; Noch einmal versuchen | |

**Founder-Seite der Prüfung (W1):** Kennzahlen und Zu-tun-Liste in `FDB-01`, Prüfungen in `FND-01a`/`FDB-08`.

| Kennung | Knoten | Zustand | Aktionen → Ziel | Folgen |
|---|---|---|---|---|
| FND-01a / b | 3021:20528 / 20728 | Prüfungen offen / leer | Prüfen → `FND-02a`/`b`; Zurück zur Startseite → `FDB-01` | |
| FND-02a / b | 3021:20790 / 21027 | Prüfen: Profil+Event / nur Profil (Entwürfe nicht lesbar) | Freigeben → `FND-04a`; Rückfrage stellen → `FND-03a`; Zur Liste → `FND-01a` | |
| FND-03a / b / c | 3021:21216 / 21361 / 21551 | Rückfrage stellen / Fehler / gesendet | Rückfrage senden → `FND-03c`; Abbrechen → `FND-02` | `MAIL-03` an den Organizer |
| FND-04a | 3021:21652 | Freigeben bestätigen | Jetzt freigeben → `FND-04b`; Noch nicht → `FND-02` | Profil und Event live, `MAIL-02a`/`b`; Adresse ab jetzt fix |
| FND-04b / c / d | 3021:21786 / 21887 / 22023 | Mail übergeben / fehlgeschlagen / nicht mehr möglich | `04c`: Mail erneut senden → `04b`; sonst Zur Liste → `FND-01a` | „übergeben“ ≠ „zugestellt“ |

Mails des Blocks: `MAIL-01` Anmeldecode (3021:22879, Direkt anmelden → Startseite), `MAIL-02a`/`b` Live (3021:22975 / 23069, Zu deinem Profil → `LIV-01`), `MAIL-03` Rückfrage (3021:23161, Rückfrage ansehen → `RFG-01`).

## F5 · Live-Profil ändern und veröffentlichen (Block 3, W1)
Section „Flow 1 Block 3“ (3173:39714; bis 10.11. Frame 3027:18219). Änderungen an einem live Profil gehen ohne Prüfung durch; Adresse ist schreibgeschützt.

| Kennung | Knoten | Zustand | Aktionen → Ziel | Folgen |
|---|---|---|---|---|
| LPA-01a / b / c | 3027:18220 / 19061 / 19726 | Bearbeiten / Fehler / Speichern fehlgeschlagen | Änderungen speichern → `LPA-02`; Abbrechen und Zurück → Startseite `103f`, bei ungespeicherten Eingaben zuerst `LPA-01d` | Änderungen privat bis zur Veröffentlichung. Aufbau der Links wie `ORG-03a` (Website und Instagram untereinander, „Weiteren Link hinzufügen“, bis zu fünf Links; Figma angeglichen 23.11.). Beim Speichern gelten Name, Kurzvorstellung und mindestens ein Link oder Kontakt als Pflicht (Fehler am Feld) |
| LPA-01d (neu 23.11.) | 3231:2 (Mobil 3231:72) | Ungespeicherte Änderungen verwerfen? | Weiter bearbeiten → `LPA-01a`; Ohne Speichern verlassen → Startseite `103f` | verwirft nur die nicht gespeicherten Eingaben; ein früher gespeicherter Entwurf bleibt |
| LPA-02 | 3027:20358 | Gespeichert, privat | Vorschau ansehen und veröffentlichen → `LPA-03a`; Weiter bearbeiten → `LPA-01a`; Zurück → Startseite | |
| LPA-03a / b / c (c neu 23.11.) | 3027:20683 / 21131 / 3238:22458 (Mobil 3027:20909 / 21265 / 3238:22620) | Änderungen ansehen / keine Änderungen / Entwurf in anderem Tab geändert | Ändern → `LPA-01a`; Änderungen veröffentlichen → `LPA-04a`; Änderungen verwerfen → `LPA-06a`; Weiter bearbeiten → `LPA-01a`; Zurück → Startseite; `03b`: Profil bearbeiten, Zur Startseite | Eine Karte je geänderte Stelle (Name, Kurzvorstellung, Links und Kontakt); „Unverändert: …“ nennt nur wirklich unveränderte Felder; leere Werte „Nichts angegeben“ / „Entfernt“. `03b` erscheint, wenn der Entwurf inhaltlich dem öffentlichen Stand gleicht. `03c` erscheint, wenn beim Veröffentlichen der Entwurf nicht mehr der ist, den die Seite zeigte (Ablauf `DK001`) |
| LPA-04a / b / c / d | 3027:21399 / 21609 / 21907 / 22209 | Bestätigen / Haken fehlen / fehlgeschlagen / Bild noch nicht öffentlich | Jetzt veröffentlichen → `LPA-05`; Zurück zur Vorschau und Zurück → `LPA-03a`; `04d`: Bild noch einmal veröffentlichen | zwei Bestätigungen, beide werden im Server geprüft und mit dem Protokolleintrag festgehalten (23.11.). **`04d` wird in W1 nicht gebaut** (23.11.): Bild und Texte werden in der Datenbank mit einer Fassung zusammen veröffentlicht, ein Teil kann nicht allein scheitern; Bildwechsel im Live-Profil kommt später |
| LPA-05 | 3027:22510 | Veröffentlicht | Profil ansehen → `PUB-06a`; Zur Startseite → `103f`; Zurück → Startseite | |
| LPA-06a / b | 3027:22781 / 23053 | Verwerfen bestätigen / verworfen | Ja, verwerfen → `LPA-06b`; Nein, behalten und Zurück → `LPA-03a`; `06b`: Zur Startseite, Zurück → Startseite | Verwerfen löscht den privaten Entwurf wirklich (Funktion in der Datenbank, 23.11.); der öffentliche Stand ändert sich nicht |

## F6 · Eventliste und Eventverwaltung (Flow 2 A, W1)
Section (3045:32021). ⚠ Der Einstieg zur Eventliste von der Startseite ist nicht gezeichnet.

| Kennung | Knoten | Zustand | Aktionen → Ziel | Folgen |
|---|---|---|---|---|
| EVL-01a | 3045:32022 | Kommende Events | Verwalten → `EVM-01x` je Zustand des Events; Weiter bearbeiten → `EVT-01a` (Entwurf); Neues Event anlegen → `EVT-00a` | Suche, Filter, 25 je Seite |
| EVL-01b | 3045:32730 | Noch kein Event | Erstes Event anlegen → `EVT-00a` | |
| EVL-01c | 3045:32856 | Keine Treffer | Filter zurücksetzen → `EVL-01a` | |
| EVL-01d | 3045:33098 | Alle Zustände | wie `01a`; Nachricht ansehen → `SPR-01b` | |
| EVL-01e / f / g | 3045:33952 / 34330 / 34551 | Lädt nicht / lädt / Seite 1 von 3 | Noch einmal laden; Pager | |
| EVM-01a | 3045:35268 | Live | Eventseite ansehen → `PUB-01a`; Bearbeiten → `EVB-01a`; Verschieben → `EVV-01a`; Absagen → `EVA-01a`; Link kopieren (inline); Als neues Event kopieren → `EVM-02a`; Hinweise an Follower → `HNW-03a` | Plus: „Gespeicherte Eventvorlagen“ ⚠ nicht gezeichnet |
| EVM-01b | 3045:35850 | Live mit privaten Änderungen | Änderungen prüfen und veröffentlichen → `EVB-03a`/`b`/`c`; Änderungen verwerfen → `EVB-06a`; Hinweise → `HNW-03a` | |
| EVM-01c | 3045:36319 | Privater Entwurf | Weiter bearbeiten → `EVT-01a`; Entwurf verwerfen → `EVB-07a` | |
| EVM-01d | 3045:36818 | Abgesagt | Neuen Termin setzen → `EVV-06a`; Eventseite ansehen → `PUB-01b` | |
| EVM-01e | 3045:37108 | Von DISKOE ausgeblendet | Nachricht ansehen und antworten → `SPR-01b` | siehe F11 |
| EVM-01f | 3045:37381 | Vorbei | Als neues Event kopieren → `EVM-02a`; Eventseite ansehen → `PUB-01e` | |
| EVM-02a / b | 3045:37593 / 37840 | Kopieren bestätigen / Entwurf angelegt | Entwurf anlegen → `EVM-02b`; Abbrechen → `EVM-01`; Datum setzen → `EVT-02a`; Zur Eventliste → `EVL-01a` | Kopie ist privater Entwurf (Free) |

## F7 · Live-Event bearbeiten (Flow 2 B, W1; Hinweise W3)
Section (3072:265).

| Kennung | Knoten | Zustand | Aktionen → Ziel | Folgen |
|---|---|---|---|---|
| EVB-01a / b / c | 3047:24850 / 25639 / 26348 | Bearbeiten / Angabe fehlt / Speichern fehlgeschlagen | Änderungen speichern → `EVB-02`; Abbrechen → `EVM-01a` | |
| EVB-02 | 3047:26976 | Gespeichert | Änderungen prüfen → `EVB-03a`/`b`/`c`; Weiter bearbeiten → `EVB-01a` | |
| EVB-03a / b / c | 3047:27301 / 27615 / 27915 | „Das ändert sich“: mit Hinweis an Follower / nur Text und Bild / keine Änderungen | Weiter zur Bestätigung → `EVB-04a` bzw. bei Hinweis und Followern `HNW-01a`–`g`; Weiter bearbeiten → `EVB-01a`; `03c`: Zur Eventverwaltung → `EVM-01a` | |
| EVB-04a / b / c | 3047:28183 / 28427 / 28755 | Bestätigen / Haken fehlen / fehlgeschlagen | Jetzt veröffentlichen → `EVB-05`; Zurück zur Prüfung → `EVB-03` | Protokolleintrag; bei Hinweis: Follower-Mail nach Regel F9 |
| EVB-05 | 3047:29091 | Veröffentlicht | Eventseite ansehen → `PUB-01a`; Zur Eventverwaltung → `EVM-01a` | |
| EVB-06a / b | 3047:29359 / 29663 | Änderungen verwerfen bestätigen / verworfen | Änderungen verwerfen → `EVB-06b`; Abbrechen → `EVM-01b`; `06b` → `EVM-01a` | |
| EVB-07a / b | 3047:29867 / 30139 | Entwurf verwerfen bestätigen / verworfen | Entwurf verwerfen → `EVB-07b`; Abbrechen → `EVM-01c`; `07b` → `EVL-01a` | |

## F8 · Verschieben und Absagen (Flow 2 C, W1; Hinweise W3)
Section (3072:266).

**Stand Code (25.11., PR A, keine Migration):** `EVV-01` bis `05` und `EVA-01`/`02` sind gebaut, Deutsch und Englisch (Katalog Z33). Routen unter `/organizer/events/[id]/`: `reschedule` (EVV-01), `reschedule/open` (EVV-02), `schedule` (EVV-05a, nur für wartende Events), `rescheduled` (EVV-04a), `postponed` (EVV-04b), `scheduled` (EVV-05b), `cancel` (EVA-01), `cancelled` (EVA-02). Die Ergebnisseiten sind nur im passenden Stand erreichbar, sonst geht es zur Verwaltung. Ohne Follower in Welle 1: das Kontrollkästchen „Hinweis an Follower sofort senden“, alle Follower-Sätze und `MAIL-08a/c/d` fehlen. 

**Stand Code (25.11., PR B, mit Migration):** `EVV-06a`/`b` sind gebaut unter `/organizer/events/[id]/reopen` und `/reopened`; Einstieg aus `EVA-02` („Neuen Termin setzen“) und aus der Verwaltung eines abgesagten Events. Die Datenbankfunktion `reopen_event` hebt die Absage auf, veröffentlicht eine neue Fassung aus dem veröffentlichten Stand mit nur Beginn und Ende geändert, setzt den Stand auf „verschoben“ und lässt den privaten Entwurf das Datum übernehmen. `/reschedule` leitet bei einem abgesagten Event auf `/reopen` um.

| Kennung | Knoten | Zustand | Aktionen → Ziel | Folgen |
|---|---|---|---|---|
| EVV-01a / b | 3061:25924 / 26651 | Verschieben, Ersatztermin steht fest / Datum in der Vergangenheit | Termin verschieben → `EVV-04a`; Termin steht noch nicht fest → `EVV-02a` | Hinweis an Follower, `MAIL-08a` |
| EVV-02a / b | 3061:27298 / 27588 | Ohne neuen Termin / fehlgeschlagen | Ohne Termin verschieben → `EVV-04b`; Ersatztermin steht fest → `EVV-01a`; `02b`: Noch einmal versuchen | `MAIL-08d` |
| EVV-04a / b | 3061:28154 / 28462 | Ersatztermin veröffentlicht / Neuer Termin folgt | Zur Eventverwaltung → `EVM-01a`; Eventseite ansehen → `PUB-01c`/`d`; `04b`: Ersatztermin eintragen → `EVV-05a` | |
| EVV-05a / b | 3061:28738 / 29221 | Ersatztermin eintragen / eingetragen | Termin eintragen → `EVV-05b`; Zur Eventverwaltung → `EVM-01a` | `MAIL-08a` |
| EVV-06a / b | 3061:29421 / 29966 | Absage zurücknehmen, neuen Termin setzen / Event wieder geöffnet | Event wieder öffnen → `EVV-06b`; Zur Eventverwaltung → `EVM-01a` | |
| EVA-01a / b / c | 3061:30166 / 30490 / 30810 | Absagen bestätigen / Haken fehlt / fehlgeschlagen | Event absagen → `EVA-02`; Nicht absagen → `EVM-01a` | `MAIL-08c` |
| EVA-02 | 3061:31134 | Abgesagt, veröffentlicht | Zur Eventverwaltung → `EVM-01d`; Neuen Termin setzen → `EVV-06a` | Eventseite zeigt „Abgesagt“ (`PUB-01b`) |

## F9 · Hinweise an Follower, Hilfe, Mails (Flow 2 E, W3)
Section (3072:267). Regeln (STATUS 09.11.): Standard gebündelt um 10:00 Uhr `Europe/Berlin`; mehrere Änderungen ergeben einen Hinweis, eine zurückgenommene Änderung keinen; dringend (Beginn unter 24 h, Arbeitswert) sofort nach 15 Minuten Puffer; Wahl „Stattdessen sofort senden“; höchstens ein Sofort-Hinweis je Event in 24 h; Ruhezeit 22:00 bis 07:00 → 07:00; Absagen naher Events sind von der Grenze ausgenommen (Vorschlag).

| Kennung | Knoten | Zustand | Aktionen → Ziel | Folgen |
|---|---|---|---|---|
| HNW-01a–g | 3067:27082, 27504, 28003, 28429, 28888, 29330, 29768 | Veröffentlichen mit Hinweis: 10:00 / sofort gewählt / Termin nah (automatisch sofort) / Sofort-Hinweis verbraucht / Ruhezeit nachts / schon geplant / noch keine Follower | Änderungen veröffentlichen → `HNW-02a`/`b`/`c`; Zurück zur Prüfung → `EVB-03a`; Wann bekommen Follower Bescheid? → `HLP-01a` | Hinweis wird geplant; Prüfung unmittelbar vor SES (Abo, Stand, bisheriger Versand) |
| HNW-02a / b / c | 3067:30158 / 30503 / 30815 | Veröffentlicht: 10:00 / sofort / nach der Ruhezeit | Zur Eventverwaltung → `EVM-01a`; Hilfe → `HLP-01a` | |
| HNW-03a / b / c | 3067:31127 / 31413 / 31681 | Verlauf (Zeitleiste) / leer / nicht übergeben | Zur Eventverwaltung → `EVM-01a`; Hilfe → `HLP-01a` | Einstieg aus `EVM-01a`/`b` |
| HLP-01a | 3067:32028 | Hilfeseite „Wann bekommen Follower Bescheid?“ | Zur Eventverwaltung → `EVM-01a` | Teil der Alpha (Support) |
| MAIL-12 (neu 09.11.) | 3102:14987 (Mobil 3102:15002) | an Besucher: Login-Code | Direkt öffnen → Merken-/Follow-Verwaltung (`PUB-18.07a`) | Besucher-Login-Code, Systemzweck (Freigabe 05.11.) |
| MAIL-13 (neu 09.11.) | 3102:15017 (Mobil 3102:15031) | an Besucher: Follow bestätigen | Follow bestätigen → `PUB-18.03c` (orgactive) bzw. `PUB-18.02c` | Double-Opt-in; ohne Klick passiert nichts; Hinweise auf neue Events sowie Termin-, Absage- und Ortsänderungen (Freigabe 09.11.; Text in Figma noch anzupassen, siehe Lücke 5) |
| MAIL-08a / b / c / d | 3072:17 / 75 / 153 / 207 | an Follower: Termin verschoben / Beginn und Ort geändert / Absage / Neuer Termin folgt | Zum Event, Zur Eventseite → `PUB-01x` | nur Systemzweck, Besucher-Mail-Freigabe vom 05.11.; Follow selbst ist W3 |

## F10 · Founder-Bereich (nur Desktop, Reihenfolge der Wellen)
Section (3173:39717, Seite 50; bis 10.11. Frame 3032:22070). Seitenleiste: Heute `FDB-01`, Profile `FDB-02a`, Events `FDB-06a`, Anmeldungen `FDB-07a`, Prüfungen `FDB-08`, Netzwerk `FDB-09a`, Plus `FDB-10`, Zahlen `FDB-11`, Protokoll `FDB-12`, System `FDB-13`. Listenstandard: Suche, Filter, sortierbare Spalten, 25 je Seite, Zustände leer, lädt, Ladefehler. E-Mail-Adressen in Listen gekürzt, Entwürfe nie lesbar.

| Kennung | Knoten | Zustand | Aktionen → Ziel | Folgen |
|---|---|---|---|---|
| FDB-01 | 3032:22071 | Heute | Prüfen → `FND-02a`; Ansehen → ⚠ Ziel je Eintrag; Alle 12 anzeigen → `FDB-08` | |
| FDB-02a / b / c | 3033:22190 / 22741 / 3088:29021 | Profile Liste / nichts gefunden / Filter „Konto gesperrt“ | Öffnen → `FDB-03a`/`b`/`c` je Status | Status „Konto gesperrt“ geht vor „Gesperrt“ |
| FDB-03a | 3033:22926 | Profil, live | Öffentliche Seite ansehen → `PUB-06a`; Profil sperren → `FDB-04a`; Login-Adresse ändern → `FDB-14a`; Konto sperren → `FDB-15a` | Konto-Karte mit Login-Adresse und Konto-Status |
| FDB-03b | 3033:23269 | Profil, gesperrt | Entsperren → `FDB-05a`; Antwort schreiben → `FDB-17a`; Login-Adresse ändern → `FDB-14a`; Konto sperren → `FDB-15a` | Antworten des Organizers sichtbar |
| FDB-03c | 3086:28769 | Profil, Konto gesperrt | Antwort schreiben → `FDB-17a`; Login-Adresse ändern → `FDB-14a`; Konto entsperren → `FDB-16a` | |
| FDB-06a / b | 3034:23273 / 23874 | Events Liste / Detail | Öffentliche Seite ansehen → `PUB-01a`; Event ausblenden → `FDB-06c` | |
| FDB-06c / d | 3034:24115 / 24506 | Ausblenden Formular / ausgeblendet | Event ausblenden → `FDB-06d`; Zum Event; Event wieder einblenden → `FDB-06e` | `MAIL-05` |
| FDB-07a / b / c | 3034:24775 / 25076 / 25327 | Anmeldungen (seit 11.11. mit Abschnitt „Rückmeldungen: nicht mein Projekt“) / Profil zuordnen / zugeordnet | Profil einem Login zuordnen → `07b`; Zuordnen → `07c`; Zur Anmeldeliste → `07a`; Entwurf löschen (Zeile in „Rückmeldungen“) → `07d` | Protokolleintrag. **Gebaut mit PR 3a (09.12.2026), teilweise:** `07b` (Formular), `07c` (zugeordnet, mit PR 3b um den Einladungslink ergänzt: einmal sichtbar, „Link kopieren“, neuer Link durch erneutes Zuordnen) und die Tabelle „Zuordnungen“ aus `07a` (Adressen gekürzt, Status „Noch nicht angemeldet“ / „Angemeldet“); nicht gebaut: Kacheln, „Letzte Anmeldungen“, „Rückmeldungen“, Seitenleiste des Founder-Bereichs. |
| FDB-07d / e / f (neu 11.11., Vorschlag) | 3186:29581 / 3186:29885 / 3186:30057 | Entwurf löschen: bestätigen (Z10, interne Notiz optional) / gelöscht (Z11: Protokoll, keine Mail, Zugang bleibt) / fehlgeschlagen (Z03 „Das Löschen“) | Entwurf löschen → `07e` oder `07f`; Abbrechen → `07a`; Noch einmal versuchen → `07e`; Zur Anmeldeliste → `07a`; Zum Protokoll → `FDB-12` | Antwort auf `ORG-102a` (Founder 11.11.); nur Desktop; Mail: keine; Protokolleintrag Pflicht |
| FDB-08 | 3034:25529 | Prüfungen | Prüfen → `FND-02a` | = `FND-01a` im Rahmen mit Seitenleiste |
| FDB-09a / b | 3034:25853 / 26202 | Netzwerk / Ortsbindung prüfen (W5) | Prüfen → `09b`; Bestätigen → `FDB-09c`; Ablehnen → `FDB-09d`; Rückfrage stellen → `FDB-09f` | |
| FDB-06e–h (neu 09.11.) | 3098:2 / 335 / 599 / 849 | Event wieder einblenden: Bestätigen / eingeblendet, Mail übergeben / Mail nicht übergeben / fehlgeschlagen | Event einblenden → `06f`/`06g`; Mail erneut senden → `06f`; Abbrechen → `FDB-06b` | `MAIL-11` (3098:3043) „Event wieder öffentlich“; Protokolleintrag; Prüfung unmittelbar vor SES |
| FDB-17a–d (neu 09.11.) | 3098:1107 / 1313 / 1526 / 1718 | Antwort an den Organizer: Formular / Nachricht fehlt / gesendet / Speichern fehlgeschlagen | Antwort senden → `17c`; Abbrechen → `FDB-03b`/`03c` | Antwort erscheint im Hinweis des Organizers (`SPR-01c`, `SPR-04c`); **keine Mail** (Vorschlag, siehe Lücke 5); Protokoll |
| FDB-09c–g (neu 09.11.) | 3098:1934 / 2139 / 2358 / 2563 / 2782 | Ortsbindung: bestätigt / ablehnen (Formular) / abgelehnt / Rückfrage (Formular) / Rückfrage gesendet | `FDB-09b`: Bestätigen → `09c`, Ablehnen → `09d` → `09e`, Rückfrage stellen → `09f` → `09g` | Nachricht an den Organizer in der App, keine Mail (Vorschlag); Protokoll |
| FDB-10 / 10b | 3034:26453 / 3075:41486 | Plus-Reservierungen / Detail (W4) | Zeile öffnen → `10b`; Als CSV exportieren; Adresse kopieren; Zur Liste → `FDB-10` | |
| FDB-11 / 12 | 3034:26718 / 26934 | Zahlen / Protokoll (unveränderlich) | Pager | |
| FDB-13 / b / c / d | 3034:27208 / 3039:31233 / 32096 / 32412 | System / Mails nicht übergeben / Liste lädt nicht / lädt | Erneut senden, Alle 7 erneut senden; In Sentry öffnen (extern); Noch einmal laden | Prüfung unmittelbar vor SES; abgelaufene Codes gehen nicht erneut raus |
| FDB-13e (neu 10.11.) | 3125:1159 | System: Ergebnis nach „Alle 7 erneut senden“ | Liste mit „Übergeben“ und „Nicht mehr nötig“; Hinweis: übergeben ist nicht angekommen | Vorprüfung vor SES |
| FDB-14a / b / c | 3039:32672 / 33043 / 33405 | Login-Adresse ändern / ungültig / geändert | Login-Adresse ändern → `14c`; Abbrechen → `FDB-03`; Zum Profil → `FDB-03a` | `MAIL-07` nur an die alte Adresse; Pflicht-Grund; Protokoll |

## F11 · Sperren: Profil, Event, Konto (Founder und Organizer, W1)
Sections „Founder-Bereich“, „Sperre — Sicht von Organizer und Besucher“ (3173:39718; bis 10.11. Frame 3035:22106) und „H — Konto-Sperre“ (3082:27793), alle auf Seite 50. Gemeinsame Regeln: Grund und Nachricht an den Organizer sind Pflicht, interne Notiz freiwillig, die Mail nennt den Grund nicht, Besucher sehen nur „Diese Seite ist nicht verfügbar“, Entsperren stellt den alten Stand wieder her, mehrere Antworten des Organizers sind möglich.

| Sperre | Founder | Mail | Organizer | Entsperren |
|---|---|---|---|---|
| **Profil** (mit allen Events) | `FDB-03a` → `FDB-04a` (Formular), `04b` Grund fehlt, `04e` fehlgeschlagen → `04c` Mail übergeben / `04d` nicht übergeben (Mail erneut senden) | `MAIL-04` (3035:24087) → Zur Nachricht | `SPR-01a` (3035:22107) Hinweis → Auf die Sperre antworten → `SPR-02a` (3035:22623) → `02b` leer, `02c` gesendet, `02d` fehlgeschlagen; `SPR-01c` (3039:33640) mit Antworten, Noch eine Antwort schreiben | `FDB-03b` → `FDB-05a` → `05b`; Antwort an den Organizer `FDB-17a`–`d`; `MAIL-06` (3035:24275); `SPR-03` (3035:23709) |
| **Event** (Profil bleibt öffentlich) | `FDB-06b` → `06c` → `06d` | `MAIL-05` (3035:24181) | `EVM-01e` / `EVL-01d` → `SPR-01b` (3035:22389), mit Antworten `SPR-01d` (3125:153) → `SPR-02a` | `FDB-06d` → `FDB-06e` bis `06h`; `MAIL-11` (3098:3043) |
| **Konto** (Login, alle Profile und Events) | `FDB-03a`/`b`/`c` → `FDB-15a` (3082:27795), `15b` Grund fehlt, `15e` fehlgeschlagen → `15c` / `15d` | `MAIL-09` (3083:28894) | `SPR-04a` (3083:28419) Hinweis, mit Antworten `SPR-04e` (3125:389), Antwort gesendet `SPR-04f` (3125:589); `SPR-04b` (3083:28533) „Das geht gerade nicht“ bei Änderungsversuch; `SPR-04c` (3083:28729) Antwort (Fehler wie `SPR-02b`–`d`) | `FDB-03c` → `FDB-16a` (3082:28424) → `16b`; `MAIL-10` (3083:28928); `SPR-04d` (3083:28807). Einzelne Profil- oder Event-Sperren bleiben bestehen |
| **Besucher** | `PUB-SPR-01` (3035:23979) bei jeder der drei Sperren | | | |

Ein gesperrter Organizer bleibt angemeldet, sieht alles und antwortet, ändert aber nichts (Vorschlag, Founder 09.11.: „passt“). Konto-Sperrgründe sind noch ein Vorschlag (STATUS).

## F12 · Plus-Warteliste (W4)
Section „G — Plus-Warteliste“ (3075:28000). Wortlaut „Warteliste“ statt „Reservieren“; keine Zahlung; eine Eintragung je Konto; Startmail erst, wenn Plus buchbar ist (`AGENTS.md`, 09.11.), bis dahin weder Versand noch Code; Löschfrist mindestens 12 Monate (Arbeitsstand).

| Kennung | Knoten | Zustand | Aktionen → Ziel | Folgen |
|---|---|---|---|---|
| PLS-01a | 3077:41911 | Preise (Free, Plus hervorgehoben, Pro) | Auf die Warteliste → `PLS-02a` | Einstieg ⚠ nicht gezeichnet (Fußzeile „Preise“, Startseitenkarte) |
| PLS-01c (neu 10.11.) | 3125:1730 (Mobil 3125:1976) | Preise, nicht angemeldet | Anmelden und eintragen → Anmeldung → `PLS-02a` | Eintragung nur mit Konto, ein Eintrag je Konto |
| PLS-01b | 3077:42357 | Preise, bereits eingetragen | Angaben ansehen → `PLS-03a` | |
| PLS-02a–e | 3077:38089, 38496, 38813, 39299, 39698 | leer / drei Funktionen / Funktion und E-Mail fehlen / Anmerkung zu lang, Einwilligung fehlt / Eintragen fehlgeschlagen | Auf die Warteliste → `PLS-03a`; Abbrechen → `PLS-01a`; `02e`: Noch einmal versuchen | Einwilligung zur einmaligen Startmail, Anmerkung bis 500 Zeichen; erscheint in `FDB-10` |
| PLS-03a | 3077:40101 | Auf der Warteliste | Angaben ändern → `PLS-04a`; Zu den Preisen → `PLS-01b`; Von der Warteliste austreten → `PLS-05a` | |
| PLS-04a / b | 3077:40503 / 40820 | Angaben ändern / gespeichert | Änderung speichern → `04b`; Abbrechen → `PLS-03a`; `04b`: Zu den Preisen, Austreten | |
| PLS-05a / b / c | 3077:41130 / 41431 / 41634 | Austreten bestätigen / ausgetreten / fehlgeschlagen | Austreten → `05b` (Auswahl, Anmerkung, Einwilligung werden gelöscht); Auf der Liste bleiben → `PLS-03a`; `05b`: Zu den Preisen → `PLS-01a` | Protokolleintrag |

---

## F13 · Besucher: Merken, Follow, Kalender, Login (W3, Entwürfe im Alt-Stil)
Sections „PUB-17 Follow-Platzierung“ (2839:47447) und „PUB-18 Besucheraktionen“ (2939:11702) auf Seite 40. Die Frames sind **gezeichnet, aber nicht im v2-Stil** (Dialog-Ausschnitte 954 px, nicht seitenweise). Die Zuordnung unten ist aus den Frame-Namen abgeleitet; Inhalt und Stil sind im Review gegen UX-Framework und Beschluss „Bestätigen statt Dialoge“ zu prüfen. Besucher-Mails: `MAIL-12` Login-Code, `MAIL-13` Follow bestätigen (neu 09.11.), `MAIL-08a`–`d` Hinweise.

| Kennung | Knoten | Zustand | Aktion → Ziel | Folgen |
|---|---|---|---|---|
| PUB-17a | 2839:47448 (Mobil 2839:47459) | Veranstalterprofil mit Follow-Section (Variante B) | Neue Events per E-Mail erhalten → `PUB-18.03a` | ⚠ siehe Lücke 5 (Mailumfang) |
| PUB-17b | 2841:58778 (Mobil 2841:58802) | Merken-Dialog mit Follow-Angebot | Merken → `PUB-18.01a`; Follow → `PUB-18.03a` | |
| PUB-18.01a–e | 2654:7648, 7857, 8036, 8217, 8376 | Merken: gespeichert / E-Mail zum Sichern / Code / zusammenführen / zusammengeführt | Code anfordern → `MAIL-12`; Code eingeben → Verwaltung | Besucher-Login mit E-Mail-Code |
| PUB-18.02a–c | 2654:8470, 8651, 8810 | Event-Abo: E-Mail / bestätigen ausstehend / aktiv | Bestätigen → `MAIL-13` | Double-Opt-in |
| PUB-18.03a–c | 2654:8908, 9097, 9256 | Veranstalter-Follow: E-Mail / ausstehend / aktiv | wie `02` | |
| PUB-18.04a–d | 2654:9354, 9533, 9712, 9871 | Fehler: E-Mail / Code / Link abgelaufen / entfernt | neu anfordern | |
| PUB-18.05a–b, 06a–d, 07a–b, 08a–b | 2658:7978 … 2658:9364 | Verwalten: Event, Veranstalter, alle, abgelaufen/angefordert | Abbestellen, Zweck bestätigen | |
| PUB-18.10a–d | 2661:9020, 9189, 9352, 9513 | Kalender: Auswahl / Download gestartet / fehlgeschlagen / ohne Datum | Datei herunterladen (keine Mail) | |

### F13 in v2: Vorschlag für die Überarbeitung (10.11.2026, nicht abgenommen)
Bestand: `PUB-17`/`PUB-18` mit rund 41 Dialog-Ausschnitten (954 px) und der Klickprototyp auf Seite 60. Vorschlag: **Seiten statt Dialoge** (Beschluss „Bestätigen statt Dialoge“), Mobil zuerst, Desktop danach, Texte aus dem Katalog `12-zustandstexte.md`, Fehler und Laden über die Muster in `11`. Der Bestand ist 1:1 zuordenbar:

| Block | Screens (neu) | Ersetzt | Mails |
|---|---|---|---|
| 0 Gäste-Rahmen (Founder, 10.11., 12:06: „fehlt noch“) | Navigationsleiste für Gäste (Desktop und Mobil) und Bereich „Deine Merkliste und Abos“ (Merkliste, E-Mail-Abos, Anmeldestand, Abmelden); Einstieg aus Kopfzeile und aus den Mails | – | `MAIL-12` Einstieg per Code |
| 1 Follow | `FOL-01` E-Mail und Einwilligung (Fehler: M7, M2), `FOL-02` Bestätigung ausstehend (erneut senden), `FOL-03a` bestätigt, `03b` Link abgelaufen, `03c` schon bestätigt | `PUB-18.03a–c`, `18.04a–c` | `MAIL-13` Bestätigung |
| 2 Merken und Besucher-Login | `MRK-01a` Merkliste (lokal) leer, `01b` befüllt, `MRK-02` Merkliste mitnehmen (E-Mail), `MRK-03a` Code eingeben, `03b` falsch oder abgelaufen, `MRK-04a` zusammenführen, `04b` zusammengeführt | `PUB-18.01a–e`, `18.04b` | `MAIL-12` Code |
| 3 Verwalten | `VWL-01` Übersicht der E-Mail-Abos, `VWL-02` Abo beenden (Bestätigung), `VWL-03` beendet, `VWL-04` alle beenden (Umfang vorher), `VWL-05` alle beendet, `VWL-06` Verwaltungslink abgelaufen, `VWL-07` neuer Link angefordert | `PUB-18.05`–`08` | Abmeldelink in jeder Mail |
| 4 Kalender | `KAL-01` Datei laden, `KAL-02` Download gestartet, `KAL-03` fehlgeschlagen, `KAL-04` Event ohne Datum | `PUB-18.10a–d` | keine |
| 5 Event-Abo (zuletzt) | wie Block 1 mit Bereich „Event“: `FOL-11` bis `FOL-13` | `PUB-18.02a–c`, `18.05` | `MAIL-13` Variante |
| Mails an Gäste | `MAIL-12`, `MAIL-13`; Hinweis auf Termin, Ort oder Absage (`MAIL-08` Stand prüfen); gebündelter Hinweis auf neue Events | | Abmeldelink, Absender, Grund des Empfangs |

Rund 25 Screens in zwei Viewports. **Entschieden (Founder, 10.11., 12:09, alle fünf Punkte):** (1) Organizer-Nachrichten weggelassen, als Plus-Vorhaben in der Alpha-Matrix vermerkt; (2) Seiten statt Dialoge; (3) Gäste-Bereich „Deine Seite“ plus Navigationsleiste (Block 0); (4) Event-Abo als Variante des Follow gezeichnet; (5) Reihenfolge wie in der Tabelle. Ursprüngliche Fragen: (1) Das Häkchen „Zusätzliche Eventnachrichten“ (Organizer-Nachrichten) bleibt **aus den Alpha-Screens** (`AGENTS.md`: weder Code noch Versand ohne eigene Freigabe); (2) Seiten statt Dialoge; (3) ein Gäste-Bereich „Deine Seite“ mit Merkliste und Abos statt getrennter Seiten; (4) Event-Abo jetzt als Variante zeichnen; (5) Reihenfolge der Blöcke wie in der Tabelle.

### F13 in v2: gezeichnet (Block 0 und 1, 10.11.2026, Review ausstehend)
Section „ENTWURF v2 · W3 · F13 Gäste — Rahmen, Merkliste und Abos, Follow“ (3132:32606), seit 10.11. auf Seite 60 (vorher Seite 20). Frames je Desktop und Mobil. Alle Seiten tragen die Gäste-Kopfzeile `NAV-01` (Wortmarke links, Button „Gemerkt“ (Option A, Founder 10.11., 13:07; vorher „Deine Seite“), mit Zahl der Merkungen in Klammern, sobald es welche gibt).

| Kennung | Knoten (Desktop / Mobil) | Zustand | Aktion → Ziel | Anmerkung |
|---|---|---|---|---|
| NAV-01a / b | 3132:32607, 3132:32695 / 3132:32735, 3132:32775 | Gäste-Kopfzeile ohne / mit Merkungen, Deutsch (Umschalter „EN / DE“, DE aktiv) | „Gemerkt“ → `GST-01a`–`c`; „EN“ / „DE“ wechselt die Sprache | Vorschlag für eine Komponente auf Seite 10; nicht angelegt, bis der Founder zustimmt |
| NAV-01c / d (neu 10.11., Vorschlag) | 3162:35095, 3162:35136 / 3162:35177, 3162:35218 | wie a / b, Englisch (EN aktiv, „Saved“ / „Saved (2)“) | wie a / b | Sprachumschalter (Beschluss 10.11., 14:46: Standard Englisch, Wahl im Browser gemerkt). **Überarbeitet nach Founder-Review 10.11., 14:59** („Buttons sehen komisch aus“): statt zweier Buttons jetzt die Komponente `DISKOE / Tabs` (Seite 10, 2 Parts) mit den Beschriftungen „EN“ und „DE“; aktiver Tab weiß mit Rand (Token `border`), Tabs 44 × 44 px, Spur 94 × 50 px. Im Code Radiogruppe mit Namen „Sprache“ (`aria-checked`), je `lang` „en“/„de“, `<html lang>` folgt der Wahl. Auf Mobil passt die Zeile (Wortmarke 81 + Umschalter 94 + Gemerkt (2) 149 = 332 von 342 px). **Entschieden (Founder, 10.11., 15:20): so übernehmen.** Bekannte Schwäche: der aktive Tab hebt sich nur durch Weiß und hellen Rand ab (unter 3 : 1); akzeptiert. Nur in `NAV-01`; Kopfzeilen der `PUB-01`-Frames und die Kontoeinstellung der Organizer (Sprache, Mails) sind noch nicht gezeichnet. |
| GST-01a | 3133:257 / 3133:644 | Deine Merkliste und Abos, angemeldet | Entfernen, Beenden, Abmelden, Alle E-Mail-Abos beenden → `VWL-02`/`04` (Block 3) | Merkliste, E-Mail-Abos, Anmeldung (E-Mail) |
| GST-01b | 3135:245 / 3135:571 | angemeldet, noch leer | – | Leertexte sind Einzeltexte, noch ohne Katalog-ID |
| GST-01c | 3135:343 / 3135:669 | nicht angemeldet, lokale Merkungen | Mit E-Mail anmelden → `MRK-02` (Block 2) | Karte „Merkliste mitnehmen“; Hinweis: Abos sehen und beenden nach Login; jede Mail hat einen Abmeldelink für genau dieses Abo (entschieden 10.11., 13:10) |
| FOL-01a / b / c | 3136:153 / 3136:1728; 3136:408 / 3136:1877; 3136:711 / 3136:2064 | Folgen: E-Mail eingeben / E-Mail passt nicht (Z01) / Senden fehlgeschlagen (Z03) | Folgen → `FOL-02a`; Zurück → Profil | Einwilligungstext nennt gebündelte Hinweise auf neue Events sowie Termin-, Ort- und Absagehinweise und den Abmeldelink; kein Häkchen. „E-Mail fehlt“ nutzt Z01 mit „Die E-Mail-Adresse fehlt noch.“ (kein eigener Frame) |
| FOL-02a / b / c | 3136:898 / 3136:2251; 3136:1110 / 3136:2403; 3139:33296 / 3139:33523 | Bestätigung ausstehend / Link erneut gesendet (Z14) / Wartezeit nach 3 Mails pro Stunde | Link noch einmal senden → `FOL-02b`; Andere Adresse eingeben → `FOL-01a`; Klick in `MAIL-13` → `FOL-03a` | „Wir haben dir einen Link geschickt“; Gültigkeit 48 Stunden, höchstens 3 Mails pro Adresse und Stunde (entschieden 10.11., 13:10; Wartezeit-Zustand nach dem Muster der Code-Sperre, noch nicht gezeichnet; Zahlen gehören in den Datenvertrag) |
| FOL-03a / b / c | 3136:1262 / 3136:2555; 3136:1411 / 3136:2704; 3136:1570 / 3136:2863 | Folgen bestätigt (Z11) / Link abgelaufen / schon bestätigt | Zum Profil; Neuen Link anfordern → `FOL-01a` | 03b und 03c sind Einzeltexte |

**Block 2 (Anmelden und Merkliste zusammenführen), gezeichnet 10.11. 13:30, Review ausstehend.** Das Merken selbst (Button „Merken“ und „Gemerkt“ auf Event- und Profilseite) gehört zur Eventseite `PUB-01` auf Seite 40 und ist hier nicht gezeichnet; die Liste im Browser ist `GST-01c`/`d`, deshalb entfallen `MRK-01a`/`b` aus dem Plan.

| Kennung | Knoten (Desktop / Mobil) | Zustand | Aktion → Ziel | Anmerkung |
|---|---|---|---|---|
| GST-01d | 3140:1835 / 3140:3201 | nicht angemeldet, keine Merkungen | Mit E-Mail anmelden → `MRK-02a` | Karte „Anmelden“ für wiederkehrende Gäste |
| GST-01e | 3150:34916 / 3150:35145 | angemeldet, mit Status und vergangenen Events | Entfernen, Beenden wie `GST-01a` | Neu 10.11. 13:50 (Review): Status-Badges in der Zeile (Abgesagt, Verschoben mit neuem Termin; Vorbei), vergangene Events getrennt in der Karte „Vorbei (n)“; Zahl am Button „Gemerkt“ zählt nur Events, die nicht vorbei sind (Vorschlag); Event-Abo „Endet mit dem Event“ |
| MRK-02a / b / c | 3140:153 / 3140:1893; 3140:330 / 3140:1990; 3140:582 / 3140:2128 | E-Mail eingeben / passt nicht (Z01) / Senden fehlgeschlagen (Z03) | Code senden → `MRK-03a` (Mail `MAIL-12`) | Kein Passwort; Datenschutzhinweis ohne neue Einwilligung (nur Code und abonnierte Hinweise) |
| MRK-03a / b / c | 3140:720 / 3140:2266; 3140:1035 / 3140:2497; 3140:1247 / 3140:2709 | Code eingeben (Z14) / falsch oder abgelaufen (Z01) / zu viele Versuche (zehn Minuten Wartezeit, wie `ORG-02b`) | Anmelden → `GST-01a` oder `MRK-04a`, wenn lokale Merkungen vorhanden sind; Neuen Code senden; Andere E-Mail-Adresse verwenden → `MRK-02a` | 6-stelliger Code wie beim Organizer-Login; Anmelden bei `03c` gesperrt wie in `ORG-02b` |
| MRK-04a / b | 3140:1541 / 3140:2943; 3140:1726 / 3140:3092 | Merkungen zusammenführen / zusammengeführt (Z11) | Zusammenführen → `04b`; Nicht übernehmen → `GST-01a` | Zahlen im Beispiel: 2 im Browser, 3 in der Merkliste; Doppelte werden nicht doppelt gezählt (Code) |

**Block 3 (E-Mail-Abos beenden), gezeichnet 10.11. 13:40, Review ausstehend.** Nach der Entscheidung vom 10.11. (13:10) beendet der Abmeldelink in jeder Mail genau dieses eine Abo; die Gesamtübersicht gibt es nur nach dem Login (`GST-01a`). Dadurch entfallen die früheren `VWL-06`/`07` (Verwaltungslink abgelaufen, neuer Link): Ein Abmeldelink läuft nicht ab. Die Übersicht der Abos ist `GST-01a`. Dieselbe Seite `VWL-01a` dient als Ziel des Abmeldelinks und des Buttons „Beenden“ in `GST-01a`; nur das Ziel von „Abbrechen“ unterscheidet sich (Profil bzw. Merkliste und Abos). „Entfernen“ einer Merkung in `GST-01a` geschieht sofort in der Liste, ohne eigene Seite.

| Kennung | Knoten (Desktop / Mobil) | Zustand | Aktion → Ziel | Anmerkung |
|---|---|---|---|---|
| VWL-01a / b | 3143:153 / 3143:1161; 3143:337 / 3143:1270 | Abo beenden, Bestätigung / Beenden fehlgeschlagen (Z03, Abo läuft weiter) | Abo beenden → `VWL-02`; Abbrechen | Bestätigungsseite statt Dialog; Aufruf des Links beendet noch nichts (Schutz vor automatischem Vorladen) |
| VWL-02 | 3143:579 / 3143:1419 | Abo beendet (Z11) | Zum Profil; Wieder folgen → `FOL-01a` | |
| VWL-03 | 3143:718 / 3143:1558 | Link passt nicht (Einzeltext) | Mit E-Mail anmelden → `MRK-02a` | Falls der Link beschädigt ist |
| VWL-04a | 3143:867 / 3143:1707 | Alle Abos beenden, Bestätigung (nennt die betroffenen Abos) | Alle beenden → `VWL-05`; Abbrechen → `GST-01a` | Von „Alle E-Mail-Abos beenden“ in `GST-01a` |
| VWL-05 | 3143:1052 / 3143:1856 | Alle Abos beendet (Z11) | Zu Merkliste und Abos → `GST-01a`/`b` | Merkliste bleibt |

**Block 4 (Kalender) und Block 5 (Event-Abo), gezeichnet 10.11. 14:00, Review ausstehend.**

| Kennung | Knoten (Desktop / Mobil) | Zustand | Aktion → Ziel | Anmerkung |
|---|---|---|---|---|
| KAL-01 | 3145:153 / 3145:1454 | Termin in den Kalender | Kalenderdatei laden → `KAL-02`/`03`; Abbrechen | Datei (.ics), keine Mail; Einstieg „Zum Kalender“ auf `PUB-01` (Seite 40, offen) |
| KAL-02 / 03 / 04 | 3145:337 / 3145:1563; 3145:533 / 3145:1702; 3145:718 / 3145:1851 | Datei geladen (Z11) / Laden fehlgeschlagen (Z03) / Event ohne festen Termin | Zum Event; Noch einmal versuchen | Die Datei aktualisiert sich nicht von selbst; der Hinweis sagt das („Ändert sich der Termin, lade die Datei neu“) |
| FOL-11 / 12 / 13 | 3145:873 / 3145:1970; 3145:934 / 3145:2031; 3145:1070 / 3145:2167 | Event-Abo: E-Mail eingeben / Bestätigung ausstehend (Z14) / bestätigt (Z11) | wie Follow (`FOL-01a`–`03c`) | Einwilligung nennt nur Termin, Ort und Absage (keine neuen Events). Fehlerzustände (E-Mail passt nicht, Senden fehlgeschlagen, Wartezeit, Link abgelaufen, schon bestätigt) wie bei Follow mit Event-Text; nicht einzeln gezeichnet |
| VWL-06a / b | 3145:1209 / 3145:2306; 3145:1315 / 3145:2412 | Event-Abo beenden, Bestätigung / beendet | Abo beenden; Wieder abonnieren → `FOL-11` | Ziel des Abmeldelinks in Mails zum Event-Abo |
| FOL-11b / 11c | 3374:23813 / 3374:24055; 3374:23961 / 3374:24134 | Event-Abo: Senden läuft (Button „Abonniert …“, Feld gesperrt) / Senden fehlgeschlagen (Z03, Eingabe bleibt) | wie `FOL-11` | Neu 14.12. (W3-07) |
| GST-01f / g / h | 3374:24228 / 3374:24547; 3374:24406 / 3374:24725; 3374:24866 / 3374:25072 | Merkliste: Laden fehlgeschlagen (Primär „Noch einmal laden“) / Entfernen fehlgeschlagen (Hinweis unter der Zeile) / Abgemeldet („Wieder anmelden“) | `GST-01a`, `MRK-02a` | Neu 14.12. (W3-07). „Alle E-Mail-Abos beenden“ sitzt jetzt in der Karte „E-Mail-Abos“ (W3-11/12) |
| MRK-03d | 3374:24944 / 3374:25150 | Code eingeben, neuer Code frühestens in 42 s (Button gesperrt) | `MRK-03a` | Neu 14.12. (W3-07); MRK-03c ohne gesperrten „Anmelden“ (W3-13) |
| HNW-01h | 3374:25262 / 3374:25393 | Veröffentlichen, Beginn vor 07:00: Hinweis geht trotz Ruhezeit in etwa 15 Minuten raus | `HNW-01c`, `01e` | Neu 14.12. (W3-08, Randfall). `HNW-01c`, `01d`, `01e` gab es schon |

**Mails an Gäste, Prüfung 10.11. (Seite 30, Section „Flow 2 E“, 3072:267; vorher Seite 20).**
- Abmeldelink: `MAIL-08a`–`d` haben „Nicht mehr folgen“ in der Fußzeile (Ziel `VWL-01a`). Für Gäste mit Event-Abo gilt dieselbe Mail mit der Fußzeile „Du bekommst diese Systemmail, weil du Änderungen zu {Event} abonniert hast. Abo beenden.“ (Ziel `VWL-06a`); als Textvariante festgelegt, nicht einzeln gezeichnet.
- `MAIL-12` (Login-Code) und `MAIL-13` (Folgen bestätigen) brauchen keinen Abmeldelink (kein Abo, Systemmail zum Code bzw. zur Bestätigung). Angepasst: „Follows“ zu „E-Mail-Abos“; `MAIL-13` Betreff „Bestätige, dass du … folgen willst“, Button „Folgen bestätigen“, Zeile „Du kannst das Abo jederzeit beenden. In jeder Mail steht ein Link dafür.“
- **Neu:** `MAIL-14` Neue Events gebündelt (3145:48120 / 3145:48254, Abmeldelink in der Fußzeile, nur bestätigte Events; Versandzeitpunkt laut Versandregel 09.11. in `docs/STATUS.md`, Wortlaut in `docs/archive/STATUS-bis-2026-12-14.md`, nicht in der Mail genannt) und `MAIL-13b` Event-Abo bestätigen (3145:48073 / 3145:48207).

**Einstiege auf Eventseite und Profilseite (`PUB-01`, `PUB-06`, Seite 40), angepasst 10.11. 14:20, Review ausstehend.** Die GELTEND-Frames wurden in Place geändert (nichts archiviert); die Karten sind Komponenten auf Seite 10 („Event Follow / Organizer Card“, „Event Follow / Change Card“, „Profile Header / Cover“, „Profile Module / Identity“).
- **Gäste-Kopfzeile** (`NAV-01`, Button „Gemerkt“) in der Navigation aller `PUB-01a`–`l` (Desktop und Mobil). Im Profilkopf (`PUB-06`) steht „Gemerkt“ neben „Profil teilen“ (Mobil nur als Symbol; Code braucht einen Zugänglichkeitstext „Gemerkt“). Wirkt auch in den Vorschauen des Organizers (`VOR-01a`/`b`), die den Profilkopf enthalten.
- **Follow-Karten:** Button „Folgen“ (vorher „Neue Events erhalten“), Einwilligungstext mit Verweis auf den Button, gebündelte Hinweise auf neue Events, Termin-, Ort- und Absagehinweise, Bestätigungslink, Abmeldelink in jeder Mail (`AGENTS.md`, 09.11.). „sofort“ entfernt (Versandregel: gebündelt, nur bei naher Änderung sofort). Das Eingabefeld sitzt in der Karte; Fehler, „Link gesendet“ und Bestätigung zeigen die Seiten `FOL-01b`/`02a`/`03a`. `FOL-01a` ist der Einstieg aus „Wieder folgen“ und „Andere Adresse“. Die Change-Karte (Event-Abo) verweist ebenso auf `FOL-11`–`13`.
- **Kalender:** „Zum Kalender hinzufügen“ öffnet `KAL-01` (kein Dialog, Pfeil entfernt). Der Link ist ausgeblendet bei abgesagt, Termin folgt, vorbei, Ersatztermin offen, abgesagt nach Änderung (`PUB-01b`, `c`, `e`, `k`, `l`); `KAL-04` bleibt für alte Links.
- **Merken:** „Merken“ speichert in diesem Browser; neuer Zustand `PUB-01p` (3146:94053 / 3146:94259): Button „Gemerkt“, Zeile „Nur in diesem Browser gemerkt. Mit E-Mail anmelden, um die Merkliste auf anderen Geräten zu sehen.“ (Ziel `MRK-02a`), Kopfzeile „Gemerkt (1)“.
- **Nicht geändert:** Zustände der Change-Karte „Abgesagt“ und „Vorbei“ (kein Abo möglich, wie bisher); Teilen-Dialoge `PUB-01m`–`o` (954 px, Alt-Stil): Ersatz als Vorschlag gezeichnet, siehe „Teilen und Profil-Liste (Review 10.11., 14:10)“.

### F13 Review (Founder, 10.11.2026, 13:45)
**Entschieden (Founder):**
- Die Merkliste zeigt den Status je Event (`GST-01e`): Badges „Abgesagt“, „Verschoben“ (Zeile zeigt den neuen Termin), „Vorbei“. Vergangene Events stehen getrennt in der Karte „Vorbei (n)“ am Ende der Merkliste.
- **Ein Event-Abo endet mit dem Event.** Ohne zusätzliche Frist. Die Liste sagt „Endet mit dem Event.“, `FOL-11` (Einwilligung) und `FOL-13` nennen es („Das Abo endet mit dem Event.“).
- Textpunkte umgesetzt: Eyebrow „Gast“ ersetzt durch „Merkliste“; der Button im Follow-Formular heißt „Folgen“ (Event: „Änderungen abonnieren“), der Einwilligungstext nennt genau diesen Button (ein Text, kein zweiter Name „Bestätigungslink senden“); der Hinweis am Feld sagt, dass zuerst ein Bestätigungslink kommt; die Beenden-Buttons auf `FOL-03a` fehlen (nächster Schritt ist das Profil, der Abmeldelink steht in jeder Mail). Gleiches gilt für `FOL-13` (Claude, gleiche Begründung; Founder hat `FOL-03a` genannt).
- Texte kommen weiter aus dem Katalog `12-zustandstexte.md`: Hinweisboxen mit Z-ID, übrige Seitentexte vorerst als Einzeltext (Z20 ff. bei Wellenbeginn).

**Begriffe (Vorschlag, in `12-zustandstexte.md` aufgenommen):** Verb bei Profilen „folgen“, bei Events „abonnieren“; das Substantiv ist immer „E-Mail-Abo“ (Kurzform „Abo“ im Satz). Listen und Abmeldeseiten sagen „E-Mail-Abo“.

**Technische Vorschläge (Founder hat die Empfehlung erbeten, keine Figma-Frage, vor Wellenbeginn W3 zu bestätigen):**
- **Tokens in Links** (Bestätigungs-, Abmelde-, Login-Link): Token im Fragment (`#…`), das nie an den Server geht; die Seite sendet es im Request-Body. So steht es in keinem Zugriffslog (`AGENTS.md`: Tokens nie in geloggten URLs). Abmeldelink: je Abo ein eigener, nicht ratbarer Token, nur als Hash gespeichert, läuft nicht ab.
- **Missbrauchsschutz** (Bestätigungs- und Code-Mails): Antwort immer gleich („Wir haben dir einen Link geschickt“), egal ob die Adresse bekannt ist; Grenze 3 Mails je Adresse und Stunde (bereits entschieden), zusätzlich Grenze je IP-Adresse und je Tag (Arbeitswerte, im Code als Konfiguration), unsichtbares Formularfeld als Bot-Falle, kein Captcha eines Drittanbieters (Datenschutz, neue Abhängigkeit). Neue Adressen bekommen höchstens die Bestätigungsmail, keine weitere Mail ohne bestätigtes Abo.

**Noch offen:** Matrix F13 (siehe `11-muster-und-zustaende.md`), Teilen-Dialoge `PUB-01m`–`o`, `NAV-01` als Komponente, Archiv der alten `PUB-17`/`PUB-18` nach Abnahme.

### Teilen und Profil-Liste (Review 10.11., 14:10, Vorschlag, Review ausstehend)
**Teilen ohne Dialog (Vorschlag).** Die alten Frames `PUB-01m`–`o` zeigen einen Dialog mit „Link kopieren“, „Über WhatsApp teilen“ und „Weitere Optionen“. Das widerspricht PP-05 (ein Tipp; Systemdialog mobil, Link kopieren am Desktop) und dem gebauten Stand (`SHARE-01`: `navigator.share`, sonst Link kopieren). Neu gezeichnet, Seite 40, Section „GELTEND · PUB-01 Eventseite“ (unterhalb der alten Frames; Section vergrößert), je Desktop und Mobil, als Zustände der Eventseite statt als Dialog (Muster M8):

| Kennung | Knoten (Desktop / Mobil) | Zustand | Anmerkung |
|---|---|---|---|
| PUB-01q | 3154:46856 / 3154:46956 | Teilen: Link kopiert (Z11: „Link kopiert.“ / „Du kannst ihn jetzt einfügen, wo du willst.“) | Hinweis unter „Merken“ und „Teilen“, wie `LIV-02` |
| PUB-01r | 3154:47056 / 3154:47256 | Teilen: Kopieren fehlgeschlagen (Z03) | Hinweis, Feld „Link zum Event“ zum Markieren, „Noch einmal kopieren“, wie `LIV-03` |

- **Mobil mit Teilen-Funktion des Geräts:** Das Betriebssystem öffnet seinen eigenen Dialog; dafür gibt es keinen Frame. `PUB-01q`/`r` gelten, wenn der Browser das nicht kann.
- **Entfallen im Vorschlag (Founder entscheidet):** „Über WhatsApp teilen“ und „Weitere Optionen“ (der Systemdialog enthält beides; ein eigener WhatsApp-Knopf wäre ein zweiter Weg zum selben Ziel), der Satz „Es wurde noch keine Nachricht verschickt“ (kein Nutzen) und „Deine private Merkliste bleibt privat“ (im Dialog entfällt der Platz dafür). Die alten `PUB-01m`–`o` sind am 10.11. (14:40) archiviert (Seite 90).

**Profil-Liste `PUB-06c`/`d` (Eventzeilen mit „Merken“).** Geprüft und geändert in der Komponente „DISKOE / Profile Event Row“ (Seite 10): Button „Merken“ war 40 px hoch, jetzt 44 px (Desktop und Mobil). Mobil ragte „Mehr anzeigen · 2 weitere Events“ über den Rand (404 px in 390 px Rahmen), jetzt 352 px (`PUB-06a`, `PUB-06c`). **Offen:** Zustand „Gemerkt“ der Eventzeile ist nicht gezeichnet (Vorschlag: Button heißt „Gemerkt“, wie auf `PUB-01p`; kein eigener Frame, Muster wie M8).

**Weitere Befunde (Review 14:10):**
- **Event-Karte:** Der Button hieß „Bei Änderungen benachrichtigen“ und der Link „Bei Änderungen benachrichtigt werden ↓“. Nach dem Begriff „abonnieren“ (Katalog) jetzt „Änderungen abonnieren“; der Einwilligungstext nennt den Button und „Das Abo endet mit dem Event.“ (Komponente „Event Follow / Change Card“, 4 Texte auf Seite 10, 22 auf Seite 40).
- **Du-Form:** „Was ihr vor dem Besuch wissen wollt.“ (Gut zu wissen, 23 Vorkommen) ist jetzt „Was du vor dem Besuch wissen willst.“ In `components/public/event-view.tsx` (Zeile 253) steht noch die alte Fassung; Anpassung im Code folgt mit der nächsten Code-Aufgabe.
- **Tippgröße (Founder: „Ja bitte“, 10.11., 14:20, umgesetzt):** Buttons mit 40 px sind auf `Size=Large` (44 px) gesetzt: in den Komponenten auf Seite 10 (48 Instanzen: u. a. Follow-Karten, Change Card, Gut zu wissen, Profilmodule, Event Row, Page Header, Empty State, Profile Banner, Spotify-Platzhalter), in allen Frames auf Seite 40 (16 weitere) und in den v2-Sections auf Seite 20 (Founder-Bereich, `EVL-01g`, Vorschau; Pagination 43 auf 44). Layouts geprüft an `PUB-01a`, `PUB-06a`, `EVL-01g`: nichts verrutscht. **Nicht angefasst:** ältere Sections auf Seite 20 (`ORG-A`/`ORG-B` GELTEND alt, „nicht im Durchstich“ D2 und OR; zusammen 235 Buttons mit 40 px) und die Buttons „Teilen“/„Profil teilen“ in den verkleinerten Profilkopf-Vorschauen (`ORG-06`). In den Vorschau-Frames `VOR-01a`/`b` hieß der Follow-Button noch „Neue Events erhalten“, jetzt „Folgen".

## Lücken und offene Zuordnungen (Stand 09.11.2026, abends)
**Seit dem ersten Entwurf gezeichnet (Review ausstehend):** ORG-01/02 in v2; Vorschau `VOR-01a`/`b`; Einstiege „Dein Bereich“ auf der Startseite; `ORG-102a`–`c`; Founder: `FDB-17a`–`d` (Antwort), `FDB-06e`–`h` mit `MAIL-11` (Event einblenden), `FDB-09c`–`g` (Ortsbindung); Preisformen `EVT-04f`–`n`; Zusatzfragen `EVT-07b`–`e` (Vorschlag); Besucher-Mails `MAIL-12`, `MAIL-13`.

**Offen (Entscheidung des Founders nötig):**
1. **`EVT-09` (Founder 11.11.: „Passt so“, nach Erklärung):** „Später weitermachen“ nach einem Fehler führt zu `EVT-09c` (nicht gesichert, Eingaben dieses Schritts bleiben in diesem Browser). Dazu `EVT-09a` (Speichert) und `EVT-09b` (Keine Verbindung).
2. **Eventgestaltung und Profilgestaltung** (alt `ORG-43`, `44`, Section `ORG-E`, `PUB-13`) sowie **Plus „Gespeicherte Eventvorlagen“**: nicht in v2. Gehören zu Welle 6 (Profil-Editor) und brauchen zuerst die Entscheidung, was Organizer gestalten dürfen.
3. **~~`ORG-91` „Programm und Besuch“~~ (entschieden 10.11., 16:20, Founder):** Musikrichtungen im Baustein Musik (`EVT-07m-h`), weitere Teilnahmebedingungen und Beteiligte als Bausteine „Mitbringen und Teilnahme“ und „Beteiligte“ (im Picker `EVT-07m-b`; Aufklapp-Zustände `EVT-07m-j` und `-k`, gezeichnet 11.11.), `ORG-91` archiviert.
4. **Besucher-Entwürfe `PUB-17`/`18`:** `PUB-17c`–`e` am 11.11. archiviert (Section 3183:21833, Seite 90); `PUB-17a`/`17b` bleiben im Alt-Stil, Anpassung an v2 und an „Bestätigen statt Dialoge“ steht aus.
5. **~~Mailumfang Follow~~ (entschieden 09.11., 17:55; Founder 11.11.: „sollte so passen“):** `AGENTS.md` erlaubt auch den gebündelten Hinweis auf neue Events (`FOLLOW-02`), für Free und Plus gleich. Einwilligungstext der Follow-Section (`FOL-01a`, `PUB-06a`), `MAIL-13` und `VOR-01b` nennen „neue Events“ ausdrücklich (am 11.11. in Figma geprüft). Vom Organizer verfasste Nachrichten bleiben ohne Code und Versand.
6. **`ORG-102a`:** „DISKOE löscht den Entwurf“ als manueller Schritt des Founders (Vorschlag); die Rückmeldung in der Anmeldeliste `FDB-07a` ist nicht gezeichnet. **Stand 11.11.:** Erklärung an den Founder gesendet (Löschen im Entwurf heißt in der Alpha: Rückmeldung „nicht mein Projekt“ plus Wunsch „Entwurf löschen“, Founder bestätigt, Protokoll), Founder 11.11., 12:36: zugestimmt; `FDB-07a` ergänzt und `FDB-07d`–`f` gezeichnet (11.11., Vorschlag, Review ausstehend).
7. **Zusatzfragen modular (Vorschlag 09.11., 18:10):** Bausteine statt Formatseiten, `EVT-07m-a`–`e` (Figma Seite 20, Section Flow 1 Block 2b, unterstes Band). Founder hat die Bausteine abgenommen (10.11.); `EVT-07b`–`e` sind archiviert. Pflichtbausteine (Vernissage: Besuchsmodus, Film: Sprache und Untertitel) werden in `EIN-01` geprüft.
8. **~~Founder-Bereich mobil~~ (Founder 11.11.: „Ok“):** nicht in der Alpha; auf Mobil erscheint der Hinweis „Bitte am Computer öffnen“ (`FDB-00m`, 3183:84812, Seite 50; Vorschlag, Texte Einzeltext bis Z20 ff.).
9. **Einladungsmail** (nicht freigegeben) und **Plus-Startmail** (erst bei buchbarem Plus) bleiben ohne Screen und Code.
10. **Netzwerk-Verknüpfung in Welle 5 (Lücken notiert, Founder 11.11., 12:36):** Suche in der DB beim Eintragen von Venue, Artist und Organizer, bei keinem Treffer Einladung. Offen: L1 Mitveranstaltende ohne Treffer (Vorschlag: reiner Text wie bei einem neuen Ort), L2 nur veröffentlichte Profile suchbar (Vorschlag), L3 Zwischenzustände der Einladung für Artist und Lineup neu zeichnen (`D11` Venue vorhanden, `D12` Alt-Stil), L4 doppelte oder ähnliche Profile. Details in `docs/STATUS.md` (11.11., 12:36).

## Fehlende Zustände
Die Prüfung vom 10.11. und die Matrix stehen in `docs/startpaket/11-muster-und-zustaende.md`; Hinweis- und Zustandstexte stehen im Katalog `docs/startpaket/12-zustandstexte.md`. Gezeichnet am 10.11.: `ORG-01b`, `ORG-02b`, `EVT-00i`/`j`, `EVT-03c`, `EVT-05d`–`f`, `EVT-07m-g`, `EVT-09a`–`c`, `EVT-07m-f`. Entschieden: Rückfrage-Korrektur über den Datenvertrag bzw. Code (kein Figma-Screen je Feldtyp), Eingaben bleiben bei abgelaufener Sitzung.

**Archiviert am 10.11.2026 (Founder: „Ja fang bitte damit an“):** alte `ORG-01`/`02`, `ORG-32`/`33`/`56`, `ORG-92a`–`l`, Section `ORG-C` (Zusatzfragen, ersetzt durch die Bausteine `EVT-07m`), Section `ORG-D` (nur Beschriftungen übrig), Section D16–D18 und die alten freistehenden `PLS-01a`/`PLS-01b` („Plus reserviert“). Alles auf Seite 90, Knoten-IDs unverändert. **Danach am 10.11., 16:20 archiviert:** `ORG-91` und `EVT-07b`–`e` (Seite 90, IDs unverändert).

## Archiv (09.11.2026)
Ersetzte Frames liegen auf Seite 90 „Archiv“, Knoten-IDs unverändert. Die Seiten 30 und 50 sind leer und tragen einen Hinweis.

| Archiviert | ersetzt durch |
|---|---|
| Section `ORG-A+` (2955:5775): ORG-95 bis 103g | Block 1 (ORG-95 bis 103g, dieselbe Menge) |
| `NACH-A` (2945:642) Freigabe, Rückfrage, Systemmails | Block 2c: `FND-02` bis `04`, `RFG`, `MAIL-01` bis `03` |
| `NACH-B` (2945:649) Eventverwaltung, weiteres Event, Text und Ort ändern | Flow 2 A und B: `EVL`, `EVM`, `EVB` |
| `NACH-C` (2945:656) Verschieben und Absage | Flow 2 C: `EVV`, `EVA` |
| Slice-5-Review-Flow (2859:40104) | Block 2c und Founder-Bereich |
| `INT-A` (2945:6270) Founder-Prüfung, `INT-B` (2945:6276) Ortsbindung | `FND-01` bis `04`, `FDB-09b` |
| Einzelframes aus `ORG-A` (17): ORG-03, 04, 05, 06, 09, 10 bis 14, 41, 49, 50, 51, 52, 88, 93 | Block 2a: `ORG-03a` bis `ORG-10`, `EIN-02`, `PRF-01`/`02` |
| Einzelframes aus `ORG-B` (19): ORG-15 bis 21, 30, 31, 39, 40, 45, 53 bis 55, 84, 89, 90, 94 | Block 2b: `EVT-00a` bis `EVT-09` |
| Einzelframes aus `ORG-D` (6): ORG-34 bis 38, 42 | Block 2c: `EIN-02`, `PRF-01`, `PRF-02` |
| **10.11., 14:40:** Section `PUB-18` Besucheraktionen (2939:11702, 41 Dialog-Entwürfe) | F13 v2 (Seite 20, Section „F13 Gäste“): `GST`, `FOL`, `MRK`, `VWL`, `KAL`; Organizer-Nachrichten und Verwaltungslink entfallen (Plus-Vorhaben bzw. Abmeldelink) |
| **10.11., 14:40:** Seite 60 Besucher-Klickprototyp (103 Frames) | F13 v2; kein neuer Prototyp (die Flows sind Seiten) |
| **10.11., 14:40:** `PUB-01m`–`o` Teilen-Dialoge (2661:8159, 8560, 8789) | `PUB-01q`/`r` (Teilen als Zustände) |
| **10.11., 16:20:** `EVT-07b`–`e` Zusatzfragen je Format (3102:2, 557, 979, 1311, 1633, 1975, 2307, 2735, Bandtext 3102:3151) | Bausteine `EVT-07m-a` bis `h` (Founder hat die Bausteine abgenommen) |
| **10.11., 16:20:** `ORG-91` Programm und Besuch (2688:9788) | Bausteine in `EVT-07m` (Einlass und Alter, Programm und Ablauf, Musik mit breiten Musikrichtungen, Beteiligte, Mitbringen und Teilnahme) |

**Bleibt in den alten Sections (nicht neu gezeichnet):** `ORG-A`: Teststart und Moderationsnotizen. `ORG-B`: ORG-43, 44, 91. Außerdem D11, D12, D15, D20, D21 und `ORG-E` (Wellen 5 und 6) sowie Seite 40 (öffentliche Seiten; `PUB-17` bleibt mit `17a`/`17b`; `17c`–`e` am 11.11.2026 ins Archiv, Section 3183:21833). Die Prototyp-Verknüpfungen der archivierten Frames sind unterbrochen. Seite 60 ist leer und trägt einen Hinweis (wie 30 und 50).

## Profilkopf Mobil: Aktionen in eigener Zeile (Review 10.11., 14:59)
- **Befund (Founder, Screenshot):** In der mobilen Kopfzeile des Profils (`PUB-06`) standen „DISKOE“, Typ-Kennzeichen „Veranstalter“, „Gemerkt“ und „Teilen“ in einer Zeile. Die Zeile war 332 px breit bei 310 px Platz, „Teilen“ wurde abgeschnitten. Mein Kontrastscan vom 10.11., 14:35 hatte das nicht erkannt (er prüfte nur Texte, nicht den Überlauf von Auto-Layout-Zeilen in Komponenten).
- **Lösung, 1. Versuch (14:59, verworfen):** eigene Zeile unter der Kopfzeile mit zwei beschrifteten Buttons. Founder 15:09: Der Profilkopf leidet darunter, und „Gemerkt“ wirkte größer als „Teilen“ (Ursache: Rand außen statt innen beim Gemerkt-Button, dazu andere Größe).
- **Lösung, 2. Versuch (15:09; vom Founder bestätigt 15:13: „Das sieht gut aus“, das Teilen-Symbol ist ohne Beschriftung verständlich genug, es ist kein Platz):** `Aktionen` bleibt in der Kopfzeile, auf Mobil aber als zwei gleich große Icon-Buttons (Lesezeichen, Teilen), je 44 × 44 px, Rand innen. Die Zeile ist 287 px breit bei 310 px Platz (Profiltyp 175 + 16 + 44 + 8 + 44), im Künstler:innen-Kopf 350 px Platz. Der Profilkopf sieht wieder aus wie vorher. Im Code tragen beide Buttons einen Zugänglichkeitstext („Gemerkt“, „Teilen“) und einen Tooltip bzw. `aria-label`; in der englischen Fassung „Saved“, „Share“. Geändert in `DISKOE / Profile Module / Identity` (Mobile) und `DISKOE / Artist Section / Hero` (Mobile, beide Modi), alle Instanzen (`PUB-03a`, `PUB-06a`/`b`, `PUB-08a`, `PUB-09a`/`b`/`d`/`e`, Flow 1 Block 2c, ORG-06-Vorschau). Desktop unverändert (beschriftete Buttons). **Entschieden:** Icon-Buttons ohne sichtbare Beschriftung; keine Textlinks am Ende des Kopfes.
- **Weitere Überläufe aus dem neuen Scan (219 Mobil-Frames, Seiten 20/30/40) behoben:** „Mehr anzeigen · 2 weitere Events“ war 404 px breit in 358 px (Profilmodul, `PUB-03a`, `PUB-11a`, `PUB-17a`; jetzt volle Breite, Beschriftung bricht um, 86 px hoch); „Bildausschnitt“ in `ORG-05e`, `ORG-05g`, `ORG-09c` war 16 px zu breit (jetzt volle Spaltenbreite 342 px).
- **Bewusst so:** Galerien und „Vergangene Events“ laufen auf Mobil horizontal über den Rand (Scrollliste).

## Sprache im Entwurf (10.11., 15:23)
- **Komponente `DISKOE / Gäste-Kopfzeile`** (Seite 10, Bereich DS-C, Node 3170:2269): Varianten Viewport (Desktop, Mobile) × Sprache (Deutsch, English). Enthält Wortmarke, Sprachumschalter (`DISKOE / Tabs`, EN / DE) und „Gemerkt“ / „Saved“. Zahl der Merkungen als Textüberschreibung am Button. Padding und Hintergrund gehören dem umgebenden Frame (`NAV-01*`).
- **Eingesetzt** in allen 105 `NAV-01*`-Frames (82 auf Seite 20, 23 auf Seite 40, darunter alle `PUB-01`-Frames; Stand 15:23, seit dem Aufräumen verteilt auf die Seiten 20, 30, 40, 50 und 60); Rahmengrößen unverändert. Die Frames zeigen die deutsche Fassung (DE aktiv), `NAV-01c`/`d` die englische.
- **Organizer-Bereich:** keine Einstellungsseite im Entwurf. Der Umschalter sitzt in der Kopfzeile (`DISKOE / App Header`, neue Eigenschaft „Show language“, Standard an); die Sprache wird am Konto gespeichert und bestimmt die Mails. Im Founder-Bereich (`FDB`, `FND`, 67 Instanzen) ist er ausgeblendet. Die Organizer-Frames zeigen die deutsche Fassung.


## Wörterbuch Publikum (Founder, 14.12.2026, „Passt so.“)

- **Merken / Gemerkt / Merkliste** (kein „Merkungen“). **Folgen** = neue Events und Änderungen eines Organizers. **Änderungen abonnieren** = Änderungen eines Events. **Abo** ist der Oberbegriff, **Abo beenden** überall (Listenbutton „Beenden“). **Abmelden** nur für das Ausloggen. **Hinweis** = Mail an Follower. **Mail-Anbieter** nur auf Organizer-Seiten.
- **Eventseite:** ein Formular („Änderungen abonnieren“) plus Textlink „Neue Events von {Organizer} folgen ↗“ zum Profil-Follow (PUB-01a bis r, Mobil und Desktop). Textlinks sind 44 px hoch (Tippfläche).
- **Hinweise (HNW):** „Empfänger“ = Adressen ohne Doppelte („12 Adressen“). Die Option „Stattdessen sofort senden“ sitzt in der Karte „Hinweis an Follower“.
