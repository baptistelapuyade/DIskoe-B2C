# UX-Review Welle 2 — Flyer-Erfassung (EVT-00a bis 00j, 01d, 02d, 04e)

Stand: 2026-12-01. Grundlage: `docs/startpaket/09-ux-framework.md` (Checkliste §6 A bis H, UX-01 bis UX-26), Figma-Datei `4wtHBUljZkvFetSA9ZujjY`, Seite 20, Section „ENTWURF v2 · Flow 1 Block 2b“. Gelesen sind alle 26 Frames (13 Zustände, je Desktop 1128 px und Mobil 390 px) als Bild. Dieses Review ist die erste Prüfung nach §6 für diese Frames; die Muster-Prüfung vom 10.11. (`11-muster-und-zustaende.md`) war eine Prüfung der Muster M1 bis M5, kein Screen-für-Screen-Review.

Es wurde nichts in Figma geändert. Alle Punkte sind Vorschläge; der Founder entscheidet und setzt danach „Ready for dev“.

## Was geprüft wurde, und was nicht
- **Geprüft:** Aufbau, Texte, Zustände, Hierarchie, Mobil und Desktop je Frame; Kontrast von Caption (`#676762` auf `#F1F1ED` = 5,0:1) und Warn-Pille (`#8A5A00`, rund 5,9:1 auf Weiß, auf der cremefarbenen Fläche knapp darunter, über 4,5:1) aus dem Bild gemessen; Frame-Namen und Layer-Namen von EVT-00d.
- **Nicht geprüft:** Dev-Mode-Status „Ready for dev“ (nicht lesbar), Schriftgrößen einzelner Captions (im Bild etwa 12 px, nicht gegen das Token gemessen), Tippziele außer dem Button in EVT-00d (212 × 44 px aus den Metadaten), Tastaturbedienung und Screenreader (gibt es erst am Bau), Kontrast des deaktivierten Buttons in EVT-00j (ausgenommen, aber nicht gemessen). Die Bilder der Mobil-Frames wurden für die Ansicht teilweise verkleinert; Abstände zwischen Frames habe ich deshalb nicht verglichen.

## Befunde
**Wichtig = vor dem Bauen in Figma klären. Mittel = klären, darf parallel zum Bau laufen. Klein = Hinweis.**

| Nr. | Gewicht | Frame | Befund | Kennung | Vorschlag |
|---|---|---|---|---|---|
| W2-01 | Wichtig | 02d | Das Ende steht vorausgefüllt auf 21.11.2026, 04:00, obwohl der Hinweis darunter sagt: Auf dem Flyer steht „bis open end“. Das ist ein erfundenes Ende. | UX-06, UX-04, B3 | Ende leer lassen, „Das Ende steht noch nicht fest“ als Vorschlag vorauswählen (mit Pille „Vorschlag aus Material“), Hinweistext bleibt. |
| W2-02 | Wichtig | 00h | Der Hinweis sagt „Du entscheidest im nächsten Schritt“. Es gibt aber keinen Frame, in dem man zwischen Flyer-Wert (22:00 Uhr) und Text-Wert (23:00 Uhr) entscheidet; 02d zeigt nur 22:00 ohne Konflikt. | UX-04, B2, A2 | Frame „EVT-02e Datum, Flyer und Text widersprechen sich“: zwei Auswahlpunkte „22:00 Uhr (Flyer)“ und „23:00 Uhr (Text)“ plus „Etwas anderes eintragen“; ohne Wahl kein „Passt so“. Gleiches Muster für Preis und Ort. |
| W2-03 | Wichtig | 00g, 00h, 01d, 02d, 04e | Der Original-Flyer ist neben den Vorschlägen nirgends sichtbar. Wer prüfen soll, ob die KI richtig gelesen hat, sieht nur die Werte. | UX-04, C3 | Desktop: Flyer als Vorschaubild in der rechten Spalte (links nutzen die Frames nur 560 von 1032 px). Mobil: eingeklappte Zeile „Flyer ansehen“ oben, Tippen öffnet das Bild groß. |
| W2-04 | Wichtig | 00c, 00j | Kein Bild lässt sich entfernen, nur „Datei wählen“ (ersetzen). In 00j heißt es „Entferne eins, dann geht es weiter“, aber es gibt keine Entfernen-Aktion. Außerdem zeigt 00j „3 von 3 Bildern“ mit der Warnung „zu viele“; drei sind erlaubt, der Fehler passt zum vierten Versuch. Nur ein Bild ist im Frame zu sehen. | A2, B1, D2, UX-12 | Je Bild eine Aktion „Entfernen“ (Tippziel 44 px). 00j zeigt drei Bilder und die Meldung nach dem Versuch, ein viertes zu wählen („Das vierte Bild haben wir nicht übernommen. …“). |
| W2-05 | Wichtig | 00a (und Fortschritt in allen Frames) | Titel „Wie legst du dein erstes Event an?“ und Fortschritt „Schritt 2 von 5 · Erstes Event“. EVT-00a ist laut Flow-Karte auch das Ziel von „Weiteres Event anlegen“ (ORG-103f) und „Neues Event anlegen“ (EVL-01a). Für das zweite Event stimmt beides nicht. | A2, C1 | Entscheidung nötig: (a) zwei Textvarianten („erstes“ nur, solange es noch kein Event gibt) und Fortschritt mit fünf Schritten nur im Erstablauf, oder (b) neutral „Wie legst du dein Event an?“ ohne Fortschritt. Ich schlage (a) vor. |
| W2-06 | Wichtig | 00d, 00e | 00d zeigt nur den Text „Dein Material wird gelesen …“, ohne Fortschrittsanzeige und ohne Rückmeldung für Screenreader. „Du kannst die Seite offen lassen“ legt nahe, dass Verlassen das Auslesen abbricht; 00e sagt dagegen „Dein Material ist gespeichert“. Was passiert, wenn man „Von Hand weitermachen“ tippt, steht nirgends. Ein Zustand „dauert zu lange“ fehlt. | B1, B5, UX-12, §3.6 | Unbestimmte Fortschrittsanzeige mit `role="status"`. Technisch empfehle ich einen gespeicherten Auftrag mit Status (Seite fragt ab), dann gilt der Satz „Du kannst die Seite verlassen, das Ergebnis liegt danach auf deiner Startseite bereit“. Nach 90 Sekunden Übergang in 00e. „Von Hand weitermachen“ nennt die Folge („Das Auslesen läuft im Hintergrund weiter“ oder „… wird abgebrochen“). Entscheidung des Founders (Aufwand mittel). |
| W2-07 | Wichtig | 00b, 00c, 00e | Datenschutz: Der Hinweis sagt, Flyer und Text würden „nur zum Auslesen“ genutzt und nicht veröffentlicht. 00e sagt „gespeichert“. Dauer der Speicherung, Name des Anbieters und Verbindung zur Datenschutzerklärung stehen nicht da. Die Datenschutzerklärung muss diese Verarbeitung nennen. | E1, §3.7 | Satz vorschlagen: „Wir speichern dein Material, bis das Event veröffentlicht oder verworfen ist.“ (Dauer vom Founder festlegen) plus Link „Datenschutz“ im Hinweis. Ich prüfe zum Setup, ob das Google-Modell Eingaben zum Training nutzt (Frankfurt/EU, Konditionen des Guthabens) und trage das Ergebnis in die Datenschutzentwurf-Änderungen ein. |
| W2-08 | Mittel | 04e | Die angekreuzten Zugangswege (Abendkasse, Online-Ticket) sind Vorschläge, tragen aber keine Markierung; nur Preisform und Preis haben „Vorschlag aus Material“. Außerdem steht Online-Ticket angekreuzt, ohne dass ein Linkfeld erscheint, obwohl EVT-00b sagt, der Ticketlink gehöre in Schritt 4 und die KI schlage ihn dort vor. | UX-04, C3 | Pille „Vorschlag aus Material“ an der Gruppe „Wie kommen Gäste rein?“. Linkfeld für Online-Ticket wie in EVT-04a zeigen, mit Vorschlag oder leer. |
| W2-09 | Mittel | 00g, 00h vs. 01d bis 04e | Zwei Wörter für denselben Zustand: „Erkannt“ (Ergebnis) und „Vorschlag aus Material“ (Schritte). „Erkannt“ klingt nach Feststellung. | UX-04, C1, G5 | Ein Wort. Ich schlage „Vorschlag“ in allen Frames vor (Pille klein, im Ergebnis „Vorschlag“ statt „Erkannt“); „Bitte prüfen“ und „Fehlt“ bleiben. |
| W2-10 | Mittel | 00b | Fehlender Zustand: „Material auslesen“ ist aktiv, aber nichts ist hinzugefügt. | B1, B2, UX-05 | Taste bleibt aktiv (wie die Weiter-Buttons), danach Hinweis am Feld: „Füge einen Flyer oder einen Text hinzu.“ Frame ergänzen. |
| W2-11 | Mittel | 00g, 00h | Die Pille „Fehlt“ unterscheidet nicht zwischen Pflicht und freiwillig. Pflicht vor der Veröffentlichung sind Titel, Beschreibung, Format, Beginn, Ort mit Stadt, Preis, Zugang (bei online mit Link), Atmosphäre und Eventbild; freiwillig ist nur das Ende (`eventGapCodes`). | UX-05 | Fehlendes Pflichtfeld bekommt den Hinweis „Brauchen wir vor der Veröffentlichung“; das Ende steht als „freiwillig“. (Korrigiert am 01.12.: die erste Fassung nannte Beschreibung und Atmosphäre fälschlich freiwillig.) |
| W2-12 | Mittel | 00g, 00h | Zeiten ohne Wochentag („20.11.2026, 22:00“), Schreibweise mit und ohne „Uhr“ gemischt (00h Desktop „22:00 Uhr“, 00g Mobil „22:00“). | UX-06, C4 | Im Ergebnis „Fr, 20.11.2026 · 22:00 Uhr“, Ende mit Folgetag („Sa, 21.11.2026“). Eingabefelder in den Schritten bleiben. |
| W2-13 | Mittel | 00i, 00j, Katalog | Fehlertext 00i „Dieses Format geht nicht. Erlaubt ist JPG, PNG oder WebP bis 5 MB.“ mischt Format und Größe; eine zu große Datei wäre „falsches Format“. Der Katalog (`12-zustandstexte.md`, Zeile Datei-Fehler) führt für 00i „Diese Datei geht nicht.“ und für 00j „Mehr als drei Bilder gehen nicht.“, die Frames sagen etwas anderes. | C1, C5 | Zwei Fehlertexte (Format, Größe; Größe wie in EVT-05c) und Katalog angleichen, bevor die Z-IDs vergeben werden. |
| W2-14 | Klein | 00g, 00h, 04e | Beispieldaten laufen nicht durch: 00h zeigt Preis „Erkannt“, 04e für denselben Flyer „Bitte prüfen“ (12 / 10 ermäßigt); der Beginn-Konflikt aus 00h taucht in 02d nicht auf; 00g hat Ende und Atmosphäre, 00h nicht. | B2 | Ein Beispiel (Flyer „Zwischen den Boxen“) durch alle Frames ziehen, damit der Bau kein Verhalten ableiten muss. |
| W2-15 | Klein | 04e | „12 / 10 ermäßigt“: der ermäßigte Preis geht verloren, weil der Preisschritt einen Betrag kennt. Der Hinweis sagt es ehrlich. | UX-10 | Kein Handlungsbedarf in der Alpha. Als Wunsch für später (zweiter Preis) in `08-alpha-matrix.md` vermerken. |
| W2-16 | Klein | 01d, 02d, 04e | Zwei Zähler gleichzeitig: „Schritt 2 von 5 · Erstes Event“ und „Teil 1 von 7“. Das gilt schon für die gebauten Schritte (Slice 5 und 6) und wurde damals so angenommen. | A2 | Kein Handlungsbedarf; nur bewusst halten. |
| W2-17 | Klein | alle | Layer-Namen tragen keine Text-IDs („Titel“, „Eyebrow“, „Einzeltext · Hinweis“). Der Katalog `12-zustandstexte.md` hat für diese Frames noch keine Z-IDs (die Texte stehen dort nur als Muster-Zeilen). | C5 | Z-IDs beim Bau vergeben wie in Slice 4 bis 7 (Deutsch aus Figma, Englisch Vorschlag, Review durch den Founder). Kein Hindernis für „Ready for dev“. |

## Was gut ist (Prüfung bestanden)
- Pro Screen eine Hauptaktion (A1, UX-09); „Weiter“ ist nie deaktiviert, Lücken werden später gesammelt gezeigt (UX-05).
- KI-Ergebnisse sind nie grün; „Nichts davon ist bestätigt oder öffentlich“ steht im Ergebnis und die Pflichtbestätigung heißt „Passt so“ (UX-04, UX-03).
- Unbekannt ist nicht leer: „Nicht gefunden“, „Fehlt“, Preisform mit eigener Auswahl (UX-01); „Ein leeres Feld heißt nicht ‚kostenlos‘“ steht im Preisschritt.
- Nichts geht verloren: 00e sagt „Dein Material ist gespeichert. Es ist nichts verloren“ (UX-12); jeder Fehler hat einen Weg zurück („Von Hand eintragen“).
- Konflikt zwischen Flyer und Text wird mit beiden Werten gezeigt, nicht still entschieden (00h).
- Du-Form, Ton und Doppelpunkt-Regeln (§5.1) eingehalten; Mobil und Desktop je Zustand vorhanden (B2, D4).
- G1 (nützt einer einzelnen Person), G6 (nichts hinter Bezahlschranke): erfüllt. G3/G4: nicht anwendbar, die Seiten sind privat. E3: Material und Entwürfe sind privat (am Bau zu belegen).

## Hinweise für den Bau (kein Figma-Thema)
- Inhalte aus Flyer und Text sind Daten, keine Anweisungen: Modellantwort gegen ein festes Schema prüfen, nie als HTML ausgeben, Text im Prompt klar abgrenzen (AGENTS.md: externe Inhalte sind Datenquellen).
- Flyer und Text in einem privaten Speicher, ohne Klartext in Logs oder Analytics (E2); keine Dateinamen mit Personenbezug in URLs.
- Antwortzustände (`provided / unknown / not_applicable / skipped / unanswered`) auch für Vorschläge: nicht gefundenes Feld bleibt `unanswered`, nicht leerer Text.
- Gespeichert werden getrennt: Originalmaterial, extrahierte Vorschläge, Bearbeitungsstand und bestätigte Fassung (AGENTS.md, Arbeitsweise).

## Entscheidungen für den Founder
1. **W2-01, W2-02, W2-03, W2-04, W2-08:** Frames in Figma anpassen (Vorschlag oben) oder anders lösen? Danach „Ready for dev“.
2. **W2-05:** Variante (a) zwei Textvarianten oder (b) neutral ohne Fortschritt.
3. **W2-06:** Auftrag im Hintergrund (Seite verlassen erlaubt) oder an die Anfrage gebunden (Seite offen lassen).
4. **W2-07:** Speicherdauer für Flyer und Text, Textvorschlag für den Hinweis, Änderung in der Datenschutzerklärung.
5. **W2-09:** Wort „Vorschlag“ statt „Erkannt“.

Nach deinen Entscheidungen passe ich die Frames in Figma an (nur mit deinem Ja) oder beschreibe sie als Abweichungsliste, und baue danach Welle 2.

## Umgesetzt in Figma (01.12.2026, Entscheidung des Founders: „Ja, stimme ich zu.“)
Alle fünf Entscheidungen sind in den Frames umgesetzt; der Founder prüft und setzt danach „Ready for dev“.

| Neu | Desktop | Mobil | Zweck |
|---|---|---|---|
| EVT-02e | 3278:22868 | 3278:23067 | Entscheidung bei Widerspruch zwischen Flyer und Text (W2-02), Auswahl per Radio, „Passt so“ erst nach Wahl |
| EVT-00a2 | 3279:23090 | 3279:23146 | Start für weitere Events: ohne Fortschrittsleiste, anderer Einleitungstext (W2-05). Die folgenden Schritte für weitere Events sind nicht einzeln gezeichnet; die Fortschrittsleiste entfällt dort beim Bau. |
| EVT-00b2 | 3279:23194 | 3279:23345 | Nichts angegeben und „Auslesen“ gedrückt: Hinweis „Es fehlt noch etwas“ (Erstablauf, mit Fortschritt) |
| EVT-00d2 | 3279:23519 | 3279:23664 | Auslesen dauert länger: Seite darf verlassen werden, Ergebnis liegt auf der Startseite (W2-06) |
| EVT-00i2 | 3279:23867 | 3279:23984 | Datei zu groß und Datei-Format getrennt (zwei Fehlertexte statt einem) |
| EVT-00k | – | 3279:24093 | Mobil: Flyer neben den Vorschlägen als Vollbild (W2-03) |

Geändert: 00c, 00d, 00g, 00h, 00i, 00j (Entfernen je Bild, drei Bilder), 02d (Ende leer, kein erfundenes Ende), 04e (Marker „Vorschlag“, Feld Ticket-Link). Wort „Vorschlag“ statt „Erkannt“ überall (W2-09). Aufbewahrung im Hinweistext: bis veröffentlicht oder verworfen, höchstens 30 Tage nach der letzten Änderung (W2-07); den Rechtstext schreibt der Founder, die Google-Bedingungen prüfe ich beim Aufsetzen.

Änderung am Design-System: Die Komponente „Image Upload“ (Seite 10) hat die neue Eigenschaft „Show remove button“, Standard aus. Bestehende Instanzen bleiben unverändert.

Nicht gezeichnet: Konflikt-Varianten für Preis und Ort (gleiches Muster wie 02e), Fehler bei „Passt so“ ohne Auswahl in 02e, Vollbild-Ansicht des Flyers auf dem Desktop, Verhalten beim Scrollen (Flyer bleibt sichtbar), größerer Ladekreis in 00d.

### Wording-Runde nach der Founder-Sicht (01.12.2026)
- „Material“ ist als Bezeichnung entfallen (145 Textstellen in den Frames, Eyebrows, Überschriften, Buttons, Hinweise): jetzt „Flyer oder Text“ (Button „Flyer oder Text hinzufügen“ / „… auslesen“ / „… ändern“, Überschrift „Wir lesen deinen Flyer und Text“). „Datei“ wurde bewusst nicht gewählt, weil nur Bilder (JPG, PNG, WebP) angenommen werden; „Datei“ würde auch PDF oder Word erwarten lassen. Beim Bau können die Texte nach Eingabe variieren (nur Flyer, nur Text, beides).
- Pille „Vorschlag aus Material“ nennt jetzt die Quelle: „Vorschlag aus deinem Flyer“, bei Widerspruch („Beginn“ in `EVT-02e`) „Vorschlag aus Flyer und Text“. „analysiert“ bewusst nicht verwendet (KI-Jargon, im Flow heißt es „Auslesen“).
- Textfeld: Beschriftung „Text oder Zusatzinfos (freiwillig)“, Hinweis direkt am Feld: „Zum Beispiel deine Ankündigung oder Infos, die nicht auf dem Flyer stehen (Einlass, Eintritt, Line-up). Wir lesen beides zusammen.“ Es ist eine zweite Quelle, keine Anweisung an die KI: Der Text wird wie der Flyer ausgelesen, Ergebnisse bleiben Vorschläge, bei Widerspruch fragen wir (`EVT-00h`, `EVT-02e`). Anweisungen wie „kürze den Titel“ sind nicht vorgesehen.
- Flyer-Vorschau in `EVT-00k` leicht abgerundet (Token `rounded-8`); gleiche Rundung (`rounded-6`) für die Flyer-Karten in `00g`, `00h`, `02d`, `04e` (Desktop und Mobil).
