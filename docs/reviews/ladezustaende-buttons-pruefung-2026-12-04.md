# Ladezustände von Buttons: Prüfung des Standes (04.12.2026)

Anlass: Der Founder fragt, wo im Produkt ein Button beim Speichern, Senden oder Laden kurz gesperrt sein und eine andere Beschriftung zeigen müsste („Speichere …“), und wo wir das schon hätten einbauen sollen. Grundlage: `09-ux-framework.md` §3.6 („Jeder Screen hat die Zustände … laufender Vorgang“, jeder Zustand ein eigener Figma-Frame), der Katalog `12-zustandstexte.md`, der Code unter `components/` und eine Abfrage aller Buttons in Figma (Seiten 20, 30, 40, 50, 60; 1.466 Buttons außerhalb von Seite 20).

## Kurzfassung
1. **In Figma gibt es genau drei Ladezustände für Buttons:** `ORG-96` („Code wird gesendet …“), `EVT-09a` („Speichere …“, als Muster für alle Event-Schritte) und seit 04.12. `ORG-103h` („Wird gelesen …“). Dazu kommen zwei Zustände, in denen nur der Button gesperrt ist, ohne neue Beschriftung (`ORG-05b`, `EVT-05d`: Upload läuft). Auf den Seiten 30, 40, 50 und 60 gibt es **keinen einzigen** gesperrten Ladezustand (einziger gesperrter Button: „Anmelden“ in `MRK-03c`, das ist die Sperre nach zu vielen Versuchen, kein Laden).
2. **Der Button-Baustein kennt keinen Ladezustand.** `DISKOE / Button` hat die Zustände Default, Hover & Active, Focus, Disabled. Die drei vorhandenen Ladezustände sind ein gesperrter Button mit anderem Text; `103h` hat zusätzlich einen Spinner, `ORG-96` und `EVT-09a` nicht. Das ist uneinheitlich.
3. **Der Code ist weiter als Figma.** Für 21 Katalogtexte (Z21, Z23, Z24, Z27, Z29 bis Z33, Z36) gibt es einen gebauten Ladezustand im Code ( „Reicht ein …“, „Veröffentliche …“, „Verschiebt …“ usw.), sechs davon stehen ausdrücklich als „kein Frame“ oder „nicht im Frame“ im Katalog. Der Code zeigt Text, keinen Spinner.
4. **Für Gäste-Seiten, Warteliste, öffentliche Künstler:innen-Seiten und den Founder-Bereich gibt es weder Katalogtext noch Frame.** Das sind etwa 40 Aktionen, die Server oder Mail anstoßen.

Das ist ein Versäumnis bei der Zeichnung, nicht bei der Regel: UX-Framework §3.6 verlangt den Zustand „laufender Vorgang“ je Screen, und wir haben ihn nur bei drei Aktionen gezeichnet.

## Was als Ladezustand zählt (Vorschlag der Abgrenzung)
Ein Button braucht den Zustand, wenn der Klick **etwas an den Server schickt, das einen Moment dauern kann**: speichern, senden, einreichen, veröffentlichen, bestätigen, löschen, Mail oder Code senden, Datei laden. **Kein Ladezustand nötig:** reine Navigation („Zur Eventliste“, „Zurück“, Links mit ↗), Aktionen im Browser („Link kopieren“, „Merken“, „Teilen“ öffnen). Bei „Link kopieren“ fehlt dafür die Rückmeldung „Kopiert“ (anderer Befund, Vorschlag: kurze Bestätigung am Button).

## Bestand je Bereich
Legende: **Frame** = Ladezustand in Figma vorhanden; **Text** = Katalogtext vorhanden; **Code** = im Code gebaut.

### Anmelden und Organizer-Ablauf (Seite 20)
| Aktion (Button) | Frame(s) | Frame | Text | Code |
|---|---|---|---|---|
| Code senden | `ORG-01`, `95`, `101` | ja (`ORG-96`; Frame für `ORG-101` fehlt, gleiches Muster) | Z21.email.sending | ja |
| Anmelden (Code prüfen) | `ORG-02`, `97`, `98` | **nein** | **nein** | offen |
| Neuen Code senden | `ORG-97`, `98`, `99` | **nein** (in `98` nur die Wartezeit gesperrt) | Z21.email.sending (gleich) | ja |
| Rückmeldung senden („Nicht dein Projekt“) | `ORG-102a` | **nein** | **nein** | offen |
| Weiter in Profil und Event (Schritte) | `ORG-03` ff., `EVT-01` ff. | Muster `EVT-09a` | Z24.saving.button | ja |
| Bild hochladen | `ORG-05b`, `EVT-05d` | Teil (Button gesperrt, Beschriftung unverändert „Weiter …“; Fortschritt im Bildkasten) | Z23.upload.busy | ja |
| Flyer oder Text auslesen | `EVT-00d`, `00d2`, `ORG-103h` | ja (Spinner und Zeile; `103h` seit 04.12.) | Z37.read.progress.*, Z37.homestate | offen (Slice 3/4) |
| Einreichen | `EIN-02` | **nein** | Z27.confirm.pending | ja |
| Zurückziehen | `PRF-03a` | **nein** | Z27.withdraw.pending | ja |
| Rückfrage beantworten („Angabe korrigieren“ senden) | `RFG-02a` | **nein** | **nein** | offen |

### Live-Profil, Event verwalten, Warteliste (Seite 30)
| Aktion | Frame(s) | Frame | Text | Code |
|---|---|---|---|---|
| Profiländerungen speichern / veröffentlichen / verwerfen | `LPA-01a`, `04a`, `06a` | **nein** | Z29.edit.saving, Z29.publish.pending, Z29.discard.pending | ja |
| Eventänderungen speichern / „Jetzt veröffentlichen“ / verwerfen | `EVB-01a`, `04a`, `06a`, `07a` | **nein** | Z31.edit.saving (nicht im Frame), Z30.discard.pending; für `EVB-04a` „Jetzt veröffentlichen“ **kein eigener Text** | ja |
| Entwurf anlegen (Kopie) | `EVM-02a` | **nein** („kein Frame“) | Z32.copy.pending | ja |
| Termin verschieben / eintragen / Absage zurücknehmen / absagen | `EVV-01a`, `05a`, `06a`, `EVA-01a` | **nein** („kein Frame“) | Z33.* | ja |
| Änderungen veröffentlichen mit Hinweis an Follower | `HNW-01a` | **nein** | wie `Z29.publish.pending` (Text zu prüfen) | ja |
| Auf die Warteliste / Änderung speichern / austreten | `PLS-02a`, `04a`, `05a`, `PLS-01c` | **nein** | **nein** | offen |
| Eventliste lädt | `EVL-01` | Ladezustand der Liste laut Katalog (`EVL-01f`, Z30.loading) | ja | ja |

### Öffentliche Seiten (Seite 40)
| Aktion | Frame(s) | Frame | Text | Code |
|---|---|---|---|---|
| „Link anfordern“ (Künstler:in, Seite übernehmen) | `PUB-09d` | **nein** | **nein** | offen |
| „Das bin ich“, „Bestätigung anfragen“, „Ja, Seite entfernen“ | `PUB-09a`, `09b` | **nein** | **nein** | offen |
| „Anlegen“ (Künstler:innen-Seite durch Organizer) | `PUB-09f` | **nein** | **nein** | offen |
| „Spotify laden“ (externe Einbettung nach Einwilligung) | `PUB-13a`, `PUB-08` | **nein** | **nein** | offen |

### Gäste (Seite 60)
| Aktion | Frame(s) | Frame | Text | Code |
|---|---|---|---|---|
| Folgen / Änderungen abonnieren (Event) | `FOL-01a`, `FOL-11` | **nein** | **nein** | offen |
| Link noch einmal senden, Neuen Link anfordern | `FOL-02a`, `FOL-03b` | **nein** | **nein** | offen |
| Code senden, Anmelden (Code prüfen), Neuen Code senden | `MRK-02a`, `MRK-03a` | **nein** | **nein** (Muster `Z21` passt) | offen |
| Zusammenführen | `MRK-04a` | **nein** | **nein** | offen |
| Abo beenden, Alle beenden, Wieder folgen / abonnieren, Entfernen | `VWL-01a`, `04a`, `02`, `06b`, `GST-01a` | **nein** | **nein** | offen |
| Kalenderdatei laden | `KAL-01`, `KAL-02` | **nein** (Download, Fehler „Noch einmal laden“ vorhanden) | **nein** | offen |

### Founder-Bereich (Seite 50, nur Deutsch)
| Aktion | Frame(s) | Frame | Text | Code |
|---|---|---|---|---|
| Profil, Konto sperren; Entsperren; Event ausblenden / einblenden | `FDB-04a`, `15a`, `03b`, `06c`, `06e` | **nein** | **nein** | offen |
| Login-Adresse ändern, Profil zuordnen, Entwurf löschen | `FDB-14a`, `07b`, `07d` | **nein** | **nein** | offen |
| Ortsbindung bestätigen, ablehnen, Rückfrage senden | `FDB-09b`, `09d`, `09f` | **nein** | **nein** | offen |
| Antwort senden (Organizer und Founder) | `FDB-17a`, `SPR-02a`, `SPR-04c` | **nein** | **nein** | offen |
| Mail erneut senden, „Erneut senden“ (je Zeile), „Alle 7 erneut senden“ | `FDB-04d`, `FDB-13`, `13b` | **nein** (`FDB-13d` zeigt nur das Laden der Liste) | **nein** | offen |
| Als CSV exportieren | `FDB-10` | **nein** | **nein** | offen |

## Befunde
| Nr. | Gewicht | Befund | Kennung | Vorschlag |
|---|---|---|---|---|
| LB-01 | Wichtig | Der Zustand „laufender Vorgang“ fehlt bei fast allen Aktionen. Bei Sperren, Absagen, Veröffentlichen und Senden an Gäste und Organizer (Mails, nie optimistisch) ist ein doppelter Klick der teuerste Fehler: zweite Mail, zweite Absage. | UX-Framework §3.6, UX-12, B1 | Ladezustand als Regel für jeden Server-Button (Abgrenzung oben) und als Baustein, nicht als Einzelzeichnung (LB-02, LB-03). |
| LB-02 | Wichtig | `DISKOE / Button` hat keinen Ladezustand; die drei vorhandenen sind von Hand gebaut und uneinheitlich (mit/ohne Spinner, Text ändert sich, Zweitbutton teils gesperrt, teils nicht). | C1, C5 | Neuer Zustand `Loading` im Button (Spinner links, Text „… …“, gesperrt, `aria-busy`), für Primary, Outline und Ghost, Regular und Large. Muster `ORG-96`, `EVT-09a` und `103h` danach auf den Baustein umstellen. |
| LB-03 | Wichtig | Die Regel „jeder Zustand ein Frame“ (03-screens-figma, UX §3.6) würde ca. 60 neue Frames je Desktop und Mobil bedeuten (rund 120), die sich nur im Buttontext unterscheiden. | UX §3.6, V2 | Entscheidung des Founders: **eine Mustertafel** je Aktionstyp statt Frame je Screen (Formular absenden, Bestätigungsseite, Zeilenaktion, Datei laden, Mail erneut senden) in der Section „MUSTER · Speichern, Laden, Fehler“, dazu je Aktion eine Katalogzeile (Z-ID mit Text). Einzelframes nur dort, wo mehr als der Button ändert (Upload, Auslesen, Listenladen). |
| LB-04 | Wichtig | Der Katalog hat Texte nur für Organizer-Aktionen aus Welle 1 und 2. Gäste, Warteliste, Künstler:innen-Seiten und Founder-Bereich haben keine Zeile (ca. 40 Aktionen). Neue Texte ohne Katalog-ID sind verboten. | AGENTS „Sprache“ | Eine **Wortregel** statt 40 Einzeltexte: Button zeigt „[Verb in der 3. Person Präsens] …“ wie im Code (`Reicht ein …`, `Sagt ab …`) bzw. im Gäste-Ton „Sende …“? Entscheidung des Founders zum Ton (siehe unten); Katalog bekommt je Aktion eine Z-ID. |
| LB-05 | Mittel | Zweitbutton während des Vorgangs: `EVT-09a` sperrt „Später weitermachen“, `103h` lässt „Profil ansehen“ offen, im Code sperrt `status-forms.tsx` alle Buttons der Gruppe. Keine Regel. | UX-09, B1 | Regel: Während eines Vorgangs sind alle Aktionen **derselben Gruppe** gesperrt, die ihn doppeln oder stören würden (Zweit-Absenden, „Später“, Auswahlfelder); „Abbrechen“ und reine Navigation bleiben, soweit der Vorgang sich zurücknehmen lässt (sonst gesperrt). |
| LB-06 | Mittel | Dauert der Vorgang lange (UX §3.6: ab etwa 10 s Fortschritt mit Abbruch), gibt es nur bei der KI-Auslese (`00d2`) einen Zwischenstand. Für Upload, Mail senden und Speichern fehlt „Das dauert länger als gewöhnlich“. | UX §3.6, B1 | Zwischenstand nach 10 s als Hinweis unter dem Button (Katalogzeile „Das dauert länger als gewöhnlich“), kein eigener Frame. |
| LB-07 | Mittel | Nach Ende des Vorgangs gibt es zwei Ausgänge: Erfolg und Fehler. Fehler sind für vieles gezeichnet (`Z03`, „Noch einmal versuchen“), für Aktionen ohne Ladezustand teils nicht (z. B. `FOL`, `VWL`, `MRK` haben Fehler, `PLS`, `PUB-09` nicht). | UX-12, B3 | Beim Anlegen der Mustertafel auch die Fehlerzeile je Aktionstyp prüfen. |
| LB-08 | Klein | Unterschied „Sperre“ und „Laden“: `ORG-98` („Neuen Code senden“ gesperrt wegen 60-Sekunden-Wartezeit) und `ORG-02b` sehen gleich aus wie Ladezustände (grauer Button), meinen aber etwas anderes. | UX-05 | Gesperrt wegen Wartezeit zeigt die verbleibende Zeit („Neuen Code senden (45 s)“) statt Spinner. |
| LB-09 | Klein | „Link kopieren“, „Profil teilen“, „Adresse kopieren“: kein Zustand „Kopiert“ gezeichnet. | UX-05 | Kurze Bestätigung am Button („Kopiert“), eigener Befund, kein Ladezustand. |

## Entscheidungen für den Founder
1. **Baustein:** Neuer Zustand `Loading` im `DISKOE / Button` (Spinner links, Text, gesperrt), ja oder nein? (Vorschlag: ja; Claude passt Seite 10 an und stellt `ORG-96`, `EVT-09a`, `103h` um.)
2. **Zeichnung:** Eine Mustertafel je Aktionstyp plus Katalogzeilen (Vorschlag) oder je Screen ein Frame (Regel §3.6 wörtlich, rund 120 Frames)?
3. **Beschriftung:** Das Muster im Code ist die dritte Person („Reicht ein …“, „Sagt ab …“). Bei Gästen und Founder wirkt das ebenso. Beibehalten (Vorschlag) oder „Wird gesendet …“ für alle?
4. **Spinner:** Immer Spinner plus Text (wie `103h`, Vorschlag) oder nur Text (wie Code und `ORG-96`)?
5. **Reihenfolge:** Wichtigste zuerst (Absagen, Verschieben, Veröffentlichen, Sperren, Folgen, Abo beenden, Einreichen), danach der Rest. Die Mustertafel braucht nur eine Entscheidung zu 1 bis 4.

## Entscheidungen des Founders (04.12.2026, 11:20) und Umsetzung
1. **Baustein: ja.** `DISKOE / Button` hat `State = Loading` (Figma Seite 10, `2453:242`). Umgestellt und als Bild geprüft: `ORG-96`, `EVT-09a` (Text jetzt „Speichert …“), `ORG-103h`. Regel **UX-27** steht im UX-Framework (§4.4) und in der Checkliste (B6).
2. **Zeichnung: eine Mustertafel** statt Frame je Screen (nicht rund 120 Frames). Gebaut in Figma Seite 20, Section „MUSTER · Speichern, Laden, Fehler“, Band „Ladezustand von Buttons“: Regelkarte (`3303:24260`) und neun Beispielkarten (Formular absenden, Einreichen/Bestätigen, Absagen/Löschen, Zeilenaktion, Datei laden, Mail/Code senden mit Wartezeit, langer Vorgang, Fehler am Ende, Mobil Large). Bild geprüft; dabei fand ich beschnittene Rahmen der Outline-Buttons durch meine Hilfsrahmen und habe sie behoben.
3. **Beschriftung: beibehalten** (dritte Person plus „…“). Die drei Ausreißer in der ersten Person („Speichere …“, „Veröffentliche …“, „Versuche es …“) sind am 04.12. (Founder: „deinen Vorschlag nehmen“) im Katalog auf „Speichert …“, „Veröffentlicht …“, „Versucht es …“ geändert (Z38); **Code unverändert**, folgt in einem eigenen PR.
4. **Spinner: immer Spinner plus Text.**

**Offen:** die gebauten Buttons im Code sind nicht einzeln geprüft (siehe „Nicht geprüft“).

## Anwendung in den Frames (04.12.2026, Founder: „überall, wo es Sinn ergibt“)
- **Ergebnis der Suche in allen Seiten (3.201 Button-Instanzen):** Jede Beschriftung mit „…“ steht bereits im Zustand `Loading` (`ORG-96`, `EVT-09a`, `ORG-103h` je Desktop und Mobil, dazu die Beispielkarten). Weitere Frames mit laufendem Vorgang gibt es nicht; nach Entscheidung 2 bekommen die übrigen Aktionen keinen eigenen Frame, sondern gelten über die Mustertafel und die Regel UX-27 für den Bau.
- **Wartezeit statt Laden (LB-08):** `ORG-98` zeigt „Neuen Code senden (45 s)“ im Zustand Disabled, ohne Spinner. Die Wartezeit-Anzeige von `FOL-02c` ist kein `DISKOE / Button` (nicht geändert).
- **Manueller Ausweg:** Nach 90 Sekunden wechselt `ORG-103h` auf `ORG-103h2` (Knoten `3306:62445` / `3306:62461`) mit der zweiten Aktion „Event von Hand anlegen“.
- **Aktionen-Zeilen:** Buttonreihen, die über die Spalte ragten (`ORG-97/98/02/02b`, `MRK-03a/b/c`, `PRF-01b`, `PLS-03a`), brechen jetzt um.

## Nicht geprüft
- **Figma:** Alle Buttons wurden über Beschriftung und Zustand abgefragt, nicht Frame für Frame angesehen. Buttons, die kein `DISKOE / Button`-Instance sind (z. B. Textlinks mit Aktion), fehlen in der Zählung.
- **Seite 20** wurde nur nach gesperrten oder „…“-Buttons durchsucht, nicht nach der Zahl der Aktionen je Frame; die Liste der Aktionen stammt aus Flow-Karte und Katalog.
- **Code:** Ich habe nur gezählt, wo `pending` und Katalogtexte vorkommen; ob jeder gebaute Button den Zustand wirklich zeigt (und sein Zweitbutton gesperrt ist), ist nicht geprüft.
- **Seiten 80 und 90** (Geparkt, Archiv) nicht berücksichtigt.
