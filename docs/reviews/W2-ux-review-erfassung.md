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

---

# Zweite Prüfung (03.12.2026), vor „Ready for dev“

Anlass: Der Founder will vor dem Setzen von „Ready for dev“ eine vollständige UX-Prüfung der Erfassungs-Frames nach den Änderungen vom 01.12. Grundlage wie oben (`09-ux-framework.md`, §6 A bis H, UX-01 ff., PP, V1 bis V8), dazu der Katalog `12-zustandstexte.md` (Z23, Z37) und der Stand der Extraktion (Währung seit PR #92).

Es wurde nichts in Figma geändert. Alle Punkte sind Vorschläge; der Founder entscheidet.

## Geprüft und nicht geprüft
- **Gelesen als Bild:** Desktop 00a, 00a2, 00b2, 00c, 00d, 00d2, 00e, 00f, 00g, 00h, 00i, 00i2, 00j, 01d, 02e, 04e; Mobil 00a, 00c, 00g, 00k, 02e. Mobil 00b2, 00d, 00d2, 00e, 00f, 00h, 00i, 00i2, 00j, 02d, 04e wurden nicht erneut angesehen; sie teilen Aufbau und Texte mit den Desktop-Frames (Stand 01.12.).
- **Gemessen aus dem Bild** (dunkelster Pixel gegen Fläche, Näherung): Pille „Vorschlag“ 7,4:1, „Bitte prüfen“ und Warnbox 5,3:1, „Fehlt“ 9,3:1, Fehlerbox (Rot auf Rosa) 4,9:1, Caption und Hilfetexte 5,0:1. Alle über 4,5:1.
- **Nicht geprüft:** Dev-Mode-Status „Ready for dev“ (über den MCP nicht lesbar), Tastatur und Screenreader (erst am Bau), Tippziele außer den sichtbar ≥ 44 px hohen Buttons, Caption-Größe gegen das Token (Katalog: 12/16; im Bild nicht nachgemessen).

## Die 17 Befunde vom 01.12.: Stand
Umgesetzt und im Bild bestätigt: W2-01 (Ende leer, „Das Ende steht noch nicht fest“), W2-02 (`EVT-02e`), W2-03 (Flyer-Spalte, `00k`), W2-04 (Entfernen je Bild), W2-05 (`00a2`), W2-06 (`00d2`, Text „läuft im Hintergrund weiter“), W2-07 (Aufbewahrung im Hinweis), W2-08, W2-09, W2-10 (`00b2`), W2-11, W2-12, W2-13 (`00i2` mit „Deine hat 8,2 MB“). W2-14 (ein Beispiel durch alle Frames) ist nur teilweise erfüllt, siehe W2-30.

## Neue Befunde
**Wichtig = vor „Ready for dev“ entscheiden. Mittel = darf parallel zum Bau laufen. Klein = Hinweis.**

| Nr. | Gewicht | Frame | Befund | Kennung | Vorschlag |
|---|---|---|---|---|---|
| W2-18 | Wichtig | 00g, 00h, 04e | Die Auslese liefert seit PR #92 eine Währung (15 Codes, auch „unklar“ = leer, dann „Bitte prüfen“). Die Frames kennen nur Euro: „12,00 €“, Feldbeschriftung „Preis in Euro“. Es gibt keinen Zustand für „Flyer nennt £ oder CHF“ und keinen für „Währung unklar“. Ein fremder Betrag würde im Editor still als Euro erscheinen. | UX-01, UX-04, B2 | Währung wird Teil des Preisfelds: Auswahl neben dem Betrag. Bei Vorschlag aus dem Flyer vorbelegt, bei „unklar“ leer mit „Bitte prüfen“ und Hinweis „Auf dem Flyer steht keine Währung.“ Ergebnisliste zeigt „12,00 £“ bzw. „12,00 · Währung unklar“. Alternative für die Alpha: nur Euro, fremde Währung als „Bitte prüfen“ mit Hinweis „Wir unterstützen derzeit nur Euro.“ Entscheidung des Founders; Frame `04e` und eine Zeile in `00g` ergänzen. |
| W2-19 | Wichtig | 00d, 00g, 00h, 01d, 02d, 02e, 04e, 00k | Die Frames zeigen nur den Fall „Flyer“. Bei „nur Text“ und „Flyer und Text“ gibt es keine Seitenspalte „Dein Text“, und feste Texte sagen „Flyer“: Lead in 01d („aus deinem Flyer gelesen“), Hinweise in 02d, 02e, 04e („Auf dem Flyer steht …“, „Auf dem Flyer stand keine Adresse“), Spaltentitel „Dein Flyer“. Z37 deckt nur Eyebrows, Lesezustände und Pillen ab. Wer prüft, sieht den Originaltext nicht neben den Vorschlägen. | UX-04, C3, C5 | Spalte (Mobil: Zeile) „Dein Text“ mit den ersten Zeilen und „Alles anzeigen“; bei beiden Quellen beide Karten untereinander. Quellenabhängige Texte (`flyer`/`text`/`both`) für die genannten Stellen als Z37-IDs im Katalog; im Figma genügt ein Beispielframe „nur Text“ (Spalte) und die Katalogzeilen. |
| W2-20 | Wichtig | 00d, 00d2, Startseite | „Das Ergebnis liegt danach auf deiner Startseite bereit“ ist ein Versprechen ohne Ziel: Die Startseite (ORG-103 ff.) hat keinen Zustand „Auslesen läuft“ oder „Ergebnis liegt bereit“. Offen ist außerdem, was „Zurück“ in 00d tut und was passiert, wenn das Material danach geändert wird. | B1, B5, UX-12, A2 | Startseiten-Zustand zeichnen (Karte „Auslesen läuft“ / „Ergebnis ansehen“, bei Fehler „Auslesen hat nicht geklappt, Noch einmal versuchen“). Regel für den Bau (Textvorschlag): „Zurück“ in 00d führt zu 00c, Material bleibt; ein laufendes Auslesen gilt nur, wenn sich Flyer und Text nicht geändert haben, sonst wird es verworfen und beim nächsten „Auslesen“ neu gestartet. |
| W2-21 | Mittel | 00b2, 00b, 00i | Beide Felder tragen „(freiwillig)“, während die Meldung „Es fehlt noch etwas. Füge einen Flyer oder einen Text hinzu.“ sagt, dass eins davon fehlt. Die Meldung steht oben, das Feld selbst ist nicht markiert. | UX-05, B3, C1 | „(freiwillig)“ bei „Flyer hinzufügen“ streichen; Textfeld heißt „Text oder Zusatzinfos“ (der Lead sagt schon „Eins davon reicht“). Am Bau: Meldung `role="alert"`, mit beiden Feldern verknüpft (`aria-describedby`). |
| W2-22 | Mittel | 00b, 00c, 00i, 00j | Die Buttonreihe ist mit drei Buttons breiter (bis 768 px) als die 560-px-Spalte (V1). „Weiteres Bild hinzufügen“ ist keine Navigation, sondern gehört zur Bildliste, steht aber neben den Hauptaktionen. | UX-09, V1, A1 | „Weiteres Bild hinzufügen“ unter den Zähler „1 von 3 Bildern.“ in die Bildliste. Unten bleiben „Flyer oder Text auslesen“ und „Stattdessen von Hand eintragen“. Mobil unverändert untereinander. |
| W2-23 | Mittel | 00e, 00f | Zwei Wege für dasselbe: Im Bildkasten „Datei wählen“ und „Entfernen“, darunter „Noch einmal versuchen“ / „Anderen Flyer oder Text wählen“. Der eingegebene Text steht in beiden Frames nicht da, obwohl die Zeile „Dein Flyer und dein Text sind gespeichert“ ihn nennt. Die Hinweiszeile in 00f („Das Bild ist vielleicht unscharf oder der Text zu kurz“) rät eine Ursache und passt nur bei „beides“. | UX-09, UX-04, C1 | In 00e/00f Bildkasten schreibgeschützt mit „Ansehen“ (Ändern geht über „Flyer oder Text ändern“ wie in 00g); Text als Einzeiler mit „Alles anzeigen“. Hinweis in 00f je Quelle (`flyer`/`text`/`both`) als Z37-ID. |
| W2-24 | Mittel | 00k, 00g | Mobil: „Zurück“ und „Schließen“ in 00k sind zwei Ausgänge; unklar, was „Zurück“ tut. Das Bild ist so groß wie die Spalte, Kleingedrucktes ist nicht lesbar. Desktop: kein Vergrößern (schon in der Liste „nicht gezeichnet“). | UX-04, C3, UX-09 | 00k ohne „Zurück“ und ohne Fortschritt, nur „Schließen“. Pinch-Zoom erlauben und Link „Bild in neuem Tab öffnen“. Desktop: Klick aufs Bild öffnet dieselbe Ansicht oder den Tab; keine neue Zeichnung nötig, wenn der Founder den Tab-Weg wählt. |
| W2-25 | Mittel | 00j | Drei Bilder untereinander als je 310-px-Karten: Seite 2169 px (Mobil 2363 px), Buttons und Text liegen weit unten. | V2, D4 | Bildliste als kompakte Zeilen: Vorschaubild 72 px links, Dateiname, „Datei wählen“ und „Entfernen“ rechts bzw. darunter. Spart rund 600 px. |
| W2-26 | Mittel | 00i, 00i2, 00j | Fehler nennen die Datei nicht („Dieses Format geht nicht“), bei mehreren Bildern unklar welche. Für Text über 20.000 Zeichen (Datenbankgrenze) gibt es keinen Text und keinen Frame; ein Zähler fehlt. | UX-05, B3 | Dateiname in die Zeile („flyer.pdf: Dieses Format geht nicht.“). Fehlertext Text-Länge („Dein Text ist zu lang. Es passen höchstens 20.000 Zeichen.“) als Katalogzeile; Zähler erst ab 90 % der Grenze. Beides ohne neuen Frame baubar. |
| W2-27 | Klein | 00d, 00d2, 00e, 00f, 00g, 00h | Eyebrow „Flyer oder Text · Auslesen / Ergebnis“, der Katalog sagt je Quelle „Flyer · …“, „Text · …“ oder „Flyer und Text · …“ (Z37). Bei „beides“ stimmt der Frame nicht mit dem Katalog. | C5 | Katalog gilt beim Bau; Figma-Eyebrows bei Gelegenheit angleichen. |
| W2-28 | Klein | 00e | Überschrift „Das hat nicht geklappt“ und Box „Das Auslesen hat nicht geklappt.“ sagen dasselbe. | UX-05, C1 | Box ohne erste Zeile („Der Dienst ist gerade nicht erreichbar. …“) oder Überschrift „Wir konnten nicht lesen“. |
| W2-29 | Klein | 00b, 00c | Das Textfeld schneidet im Frame die dritte Zeile an („Abendkasse.“), ohne Platz für Eingabe. | D3 | Mindesthöhe vier Zeilen, wächst mit dem Inhalt. |
| W2-30 | Klein | 00c, 00h, 02e, 04e | Beispieldaten laufen noch nicht durch: Der Text in 00c nennt „ab 22 Uhr“, 00h und 02e „23:00 Uhr laut Text“; „10997 Berlin“ kommt in keiner Quelle vor, der Text sagt nur „Hinterhof 12, Berlin“. 04e zeigt „https://“ als Wert statt als Platzhalter. | B2, UX-01 | Beispiel angleichen (Text 23 Uhr, PLZ aus dem Flyer). „https://“ als Platzhalter. |
| W2-31 | Klein | 02e | Mobil steht der Hinweis „Auf dem Flyer steht ‚bis open end‘“ zwischen Datum und Uhrzeit und trennt das Paar. | V2 | Hinweis unter beide Felder. |

## Hinweise für den Bau (kein Figma-Thema)
- **Pille nach Bearbeitung:** Ändert der Organizer einen vorgeschlagenen Wert, entfällt „Vorschlag“; der Wert gilt als eigene Eingabe (UX-04). Bestätigt ist nur, was mit „Passt so“ übernommen wird.
- **Gruppen:** Radiogruppe in `02e` und Zugangswege in `04e` als `fieldset`/`legend`; Ladezustand `00d` mit `role="status"`, Fehlerboxen mit `role="alert"`.
- **„Passt so“ ohne Wahl in 02e:** Meldung am Feld („Wähle eine Uhrzeit.“), Button bleibt aktiv (wie alle Weiter-Buttons).
- **Hängende Auslesung:** Nach 90 Sekunden 00d2, nach den drei Versuchen des Sweeps (rund drei bis vier Minuten) 00e; beides ohne Seitenwechsel des Organizers.
- **Texte:** Für 00a bis 00k fehlen Katalog-IDs (nur Z37 und Z23 sind da). Beim Bau Z-IDs vergeben (Deutsch aus Figma, Englisch Vorschlag).
- **Sprache:** „Datei wählen“ und „Keine Datei ausgewählt“ stehen mit Z23 im Katalog; „Bild wählen“ wäre genauer, ist aber kein Verstoß.

## Entscheidungen für den Founder
1. **W2-18:** Währung als Teil des Preisfelds (Vorschlag) oder nur Euro in der Alpha mit Hinweis?
2. **W2-19:** Seitenspalte „Dein Text“ und quellenabhängige Texte (Vorschlag), oder in der Alpha nur Flyer-Texte mit allgemeineren Formulierungen („in deinem Material“ ist ausgeschlossen, Entscheidung 01.12.)?
3. **W2-20:** Startseiten-Zustand für „Auslesen läuft / Ergebnis liegt bereit“ zeichnen (Vorschlag) und die Regel für „Zurück“ bestätigen.
4. **W2-21 bis W2-26:** Anpassung in Figma (Vorschläge oben) oder beim Bau als Abweichung führen?

Alle anderen Befunde sind Hinweise, die den Bau nicht blockieren. Nach den Entscheidungen zu W2-18 bis W2-20 sind die Frames aus meiner Sicht bereit; „Ready for dev“ setzt der Founder.

## Umgesetzt in Figma (03.12.2026, Entscheidung des Founders: „Wir können deine Vorschläge alle umsetzen.“)
Alle Vorschläge zu W2-18 bis W2-31 sind in Figma umgesetzt (Seite 20, Block 2b `3173:39715`, Block 1 `2965:6020`). Die Entscheidungen 1 bis 4 oben sind damit: Währung als Teil des Preisfelds, Spalte „Dein Text“ mit quellenabhängigen Texten, Startseiten-Zustände gezeichnet, W2-21 bis W2-26 in Figma. „Ready for dev“ setzt der Founder.

**Neue Frames** (je Desktop und Mobil; Block 2b unterste Reihe y = 23600, Block 1 neue Reihe y = 7100):

| Frame | Knoten (Desktop / Mobil) | Zweck | Befund |
|---|---|---|---|
| `EVT-04e2` Preis und Zugang, Währung unklar | 3290:23516 / 3290:23679 | Betrag ohne Währung: Auswahl „Währung wählen“ leer, „Bitte prüfen“, Hinweis „Auf dem Flyer steht „12“, aber keine Währung. Wähle sie aus.“ | W2-18 |
| `EVT-00g2` Ergebnis, nur Text | 3290:24100 / 3290:24297 | Quelle `text`: nur die Karte „Dein Text“, Eyebrow „Text · Ergebnis“, Ende „Fehlt“, Preis mit Währung und Textstelle | W2-19 |
| `EVT-01d2` Grundlagen, Vorschläge aus Text | 3291:23747 / 3291:23865 | Quelle `text`: Lead „aus deinem Text gelesen“, Pillen „Vorschlag aus deinem Text“, Hinweis „Im Text stand keine Beschreibung.“, Spalte (Mobil: Zeile) „Dein Text“ | W2-19 |
| `ORG-103h` Startseite, Auslesen läuft | 3291:24145 / 3291:24161 | „Wir lesen dein Event aus. Du kannst die Seite verlassen.“ Button im Ladezustand „Wird gelesen …“ (deaktiviert, mit Spinner, Muster wie `ORG-96`; geändert am 04.12. auf Hinweis des Founders) | W2-20 |
| `ORG-103i` Startseite, Ergebnis liegt bereit | 3291:24178 / 3291:24194 | „Dein Ergebnis liegt bereit. Prüfe die Vorschläge Schritt für Schritt.“ Button „Ergebnis ansehen“ | W2-20 |
| `ORG-103j` Startseite, Auslesen nicht geklappt | 3291:24211 / 3291:24227 | „Das Auslesen hat nicht geklappt.“ Buttons „Noch einmal versuchen“, „Event von Hand anlegen“ | W2-20 |

**Geänderte Frames** (Text oder Aufbau): `00g`/`00h` (Karte „Dein Text“ neben „Dein Flyer“, „Alles anzeigen“, Link „Bild in neuem Tab öffnen“), `04e` (Betrag und Währung als getrennte Felder), `00b`/`00b2`/`00c`/`00i`/`00i2`/`00j` (kein „(freiwillig)“ beim Flyer, Feld „Text oder Zusatzinfos“, „Weiteres Bild hinzufügen“ in der Bildliste, 00j als kompakte Zeilen), `00e`/`00f` (Bild schreibgeschützt mit „Ansehen“, Text als Karte, Box ohne doppelte Aussage), `00k` (nur „Schließen“, Link „Bild in neuem Tab öffnen“, Hinweis zum Vergrößern), `02d`/`02e` (Hinweis unter beide Felder).

**Design-System (Seite 10):** neuer Baustein `DISKOE / Image Row` (3289:29647, Bereich DS-A `2952:1841`) für die kompakte Bildzeile; die vier Varianten des `Form Field` (Textarea) haben eine Mindesthöhe von 112 px (vier Zeilen, W2-29).

**Regeln für den Bau (W2-20, Vorschlag, zur Bestätigung):**
- „Zurück“ in `00d` führt zu `00c`; Flyer und Text bleiben.
- Ein laufendes Auslesen gilt nur, solange sich Flyer und Text nicht geändert haben; sonst wird es verworfen und beim nächsten „Auslesen“ neu gestartet.
- Die Startseite zeigt je nach Stand des Auftrags `103h` (läuft, Button im Ladezustand ohne Aktion), `103i` (Ergebnis bereit) oder `103j` (fehlgeschlagen); „Ergebnis ansehen“ führt zu `00g`/`00h`, „Noch einmal versuchen“ zu `00d`, „Event von Hand anlegen“ zu `EVT-01a`. **Entschieden und gezeichnet (Founder 04.12.2026):** Nach 90 Sekunden wechselt `103h` auf `103h2` (Text „Das dauert länger als gewöhnlich“, Button im Ladezustand, zweite Aktion „Event von Hand anlegen“). Es gibt in jedem Zustand einen manuellen Ausweg.
- Textlänge (W2-26): Fehlertext „Dein Text ist zu lang. Es passen höchstens 20.000 Zeichen.“ ist nur als Katalogzeile da, es gibt dafür keinen Frame.

**Neue Texte** stehen mit Z-IDs im Katalog (`12-zustandstexte.md`, Abschnitt „Z37, Stand 03.12.2026“). Das Englisch ist ein Vorschlag von Claude.

**Nicht geprüft:**
- Der Status „Ready for dev“ (über den MCP nicht lesbar).
- Als Bild gelesen wurden nur `00g2` (Desktop und Mobil), `01d2` (Desktop und Mobil), `103h` (Desktop), `103i` (Desktop) und `103j` (Mobil). Alle übrigen neuen und geänderten Frames, auch `04e2`, wurden nur über ihre Zeichenketten abgefragt: Die Texte stehen wie beschrieben da (zum Beispiel „Zusatzinfos“, kein „freiwillig“, „Ansehen“, „Dein Text“, „Schließen“, „Bild in neuem Tab öffnen“, Dateiname in der Fehlerzeile, „Währung wählen“); das Aussehen und die Abstände wurden nicht erneut betrachtet.
- Ob „https://“ in `04e`/`04e2` als Platzhalter (grau) oder als Wert dargestellt ist (W2-30), blieb ungeprüft.
- Kontrast der neuen Frames: nicht erneut gemessen (gleiche Bausteine und Farben wie zuvor).
- Tastatur und Screenreader erst am Bau.

**Hinweis (kein Befund, nicht geändert):** `00d` sagt „Das dauert meist weniger als eine Minute.“ Die Messung vom 03.12. zeigt einen Median von rund 16 Sekunden, aber auch Läufe bis 57 Sekunden und Zeitüberschreitungen. Der Satz ist als Erwartung formuliert und wird beim Bau mit den Schwellen (90 Sekunden bis `00d2`) abgeglichen.
