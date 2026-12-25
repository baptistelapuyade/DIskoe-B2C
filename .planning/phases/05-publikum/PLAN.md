# Welle 3 — Publikum: Umsetzungsplan

**Stand:** 2026-12-25, `main` 5260195 (PR #116 und #117 gemergt). **Status: Vorschlag, nicht freigegeben.** Es gibt dazu keinen Code und keine Migration. Gebaut wird erst nach ausdrücklicher Freigabe des Founders und nur nach Frames mit „Ready for dev“.

Weitere Dateien: [`VERSAND.md`](VERSAND.md) (Versand, Datenschutz, Selbstprüfung), [`ABWEICHUNGEN.md`](ABWEICHUNGEN.md) (Figma, Regeln und Code im Vergleich, `AB-01` ff.), [`SCHAETZUNG-W3-W6.md`](SCHAETZUNG-W3-W6.md).

**Kennzeichnung:** **[B]** beschlossen, mit Quelle. **[V]** Vorschlag. **[O]** offen, braucht eine Entscheidung.

## 1. Ziel und Gate

Ein Gast folgt einem Profil, bestätigt per Mail, bekommt genau die zugesagten Hinweise und kann jedes Abo ohne Anmeldung beenden. Merken, Kalender, Besucher-Login, Zählungen und Event-Abo kommen dazu.

**Gate [B]** (`08-alpha-matrix.md`, Welle 3): Follow läuft Ende zu Ende mit echten Postfächern (GMX, Gmail u. a.), Rechtstexte sind live. Bis zur Alpha-Öffnung läuft alles nur auf Dev und Vorschau (`AGENTS.md`, 05.11.2026).

**Nicht Teil dieser Welle [B]:** Nachrichten der Organizer an Follower, Newsletter, Werbung (`AGENTS.md`, 09.11.2026), Venue-Follower (Welle 5), Plus-Auswertungen, Öffnungstracking (Delta v0.4 §12).

## 2. Was vor dem ersten Bau fehlt

| Punkt | Stand (geprüft am 25.12.) | Wer |
|---|---|---|
| „Ready for dev“ | Weder die Sections `3132:32606` (Gäste) und `3072:267` (Hinweise, Hilfe, Mails) noch ihre Frames haben einen Dev-Status. Dasselbe gilt für `PUB-01` und `PUB-06` | Founder |
| Fehlende Frames | Liste in `ABWEICHUNGEN.md`, Abschnitt 1. Vorschlag: Claude zeichnet sie, der Founder gibt alles zusammen frei | Claude, dann Founder |
| Gate Welle 2 | Test mit echtem Flyer laut `docs/STATUS.md` offen. Blockiert den Bau technisch nicht, sollte aber vorher erledigt sein | Founder |
| AWS-Zugang für den Versanddienst | Neuer IAM-Zugang, Configuration Set, SNS-Thema (Slice 3.1) | Founder, Anleitung von Claude |
| Entscheidungen | Abschnitt 6 | Founder |

## 3. Architektur in Kürze

**Ausgangslage im Code**
- Die App hat keinen Service-Role-Schlüssel. Sie arbeitet mit der Sitzung der Person oder als `anon` (`lib/supabase/server.ts`, `lib/public/client.ts`).
- Mails gehen nur an Organizer und nur, wenn der Founder sie auslöst (`claim_profile_mail` prüft `is_founder()`).
- Einen Dienst mit eigenen Rechten und Zeitplan gibt es schon für die Flyer-Auslese: Edge Function `capture-worker`, `pg_cron` jede Minute, `pg_net`, Secrets im Vault. Auf Dev laufen beide Zeitpläne.

**Vorschlag [V]**
1. **Eigene Edge Function `audience-worker`** nach demselben Muster. Nur sie legt Abo-Anfragen an und sendet an Gäste. Grund: Dürfte `anon` eine Abo-Funktion in der Datenbank direkt aufrufen, ließen sich Grenzen je IP und Bot-Schutz mit dem öffentlichen Schlüssel umgehen.
2. **Versand über die SES-API per HTTPS**, nicht per SMTP. Supabase sperrt in Edge Functions ausgehend die Ports 25 und 587, `lib/mail/send.ts` nutzt 587. Die API liefert außerdem die SES-Kennung, die für Bounces nötig ist.
3. **Tabellen mit Adressen liegen in `app_private`.** Dieses Schema ist über die Daten-API nicht erreichbar (`supabase/config.toml`). Zugriff nur über einzelne Funktionen.
4. **Planung in der Datenbank, in derselben Transaktion wie die Eventänderung.** Ein Trigger auf `public.events` erkennt den wirksamen öffentlichen Stand (Status, Beginn, Ort) und legt den Hinweis an. So wird keiner der vorhandenen Wege vergessen: `approve_first_publication`, `publish_event`, `cancel_event`, `postpone_event`, `reschedule_event`, `reschedule_event_date`, `reopen_event`.
5. **Eine Funktion berechnet den Versandzeitpunkt**, für die Vorschau beim Organizer und für den Versand. Zwei Berechnungen würden auseinanderlaufen.
6. **Adressen der Gäste-Seiten [V]:** `/me` mit Unterseiten. Ein Profil braucht mindestens drei Zeichen (`profiles_slug_format`), `/me` kann also nie mit einer Profiladresse kollidieren und braucht keine neue Reservierung. Dazu `/{profil}/follow`, `/e/{event}/calendar`, `/e/{event}/subscribe`.

### Datenmodell (Namen sind Vorschläge)

| Tabelle | Inhalt | Wer liest | Wer schreibt |
|---|---|---|---|
| `app_private.contacts` | Adresse, Sprache, Zustellzustand | niemand direkt | Dienst |
| `app_private.subscriptions` | Kontakt, Ziel (Profil oder Event), Zustand, Textfassung der Einwilligung, Zeitpunkte | Gast nur eigene, über Funktion | Dienst; Gast beendet über Funktion |
| `app_private.confirmations` | Hash des Bestätigungstokens, Ablauf nach 48 Stunden | niemand | Dienst |
| `app_private.request_limits` | HMAC von Adresse und IP, Zeitpunkt | niemand | Dienst |
| `app_private.notices` | geplanter Hinweis je Event oder Ankündigung je Profil: Ausgangsstand, fällig am, spätestens bis, Zustand | Organizer nur eigene, über Funktion, ohne Adressen | Trigger, Dienst |
| `app_private.deliveries` | eine Zeile je Hinweis und Kontakt, Zustand, SES-Kennung | niemand | Dienst |
| `app_private.told_states` | welcher Stand eines Events wem zuletzt mitgeteilt wurde | niemand | Dienst |
| `app_private.mail_events` | Bounce und Beschwerde, ohne Adresse | niemand | Dienst |
| `public.saved_events` | Konto, Event, Zeitpunkt | nur die Person selbst (RLS) | nur die Person selbst |
| `public.daily_counts` | Tag, Seite, Art, Anzahl | Organizer eigene, Founder alle | nur Zählfunktion |

### Zugriffsrechte

| Aktion | `anon` | angemeldeter Gast | Organizer | Founder | Dienst |
|---|---|---|---|---|---|
| Abo anfragen | nein, nur über App und Dienst | nein, ebenso | – | – | ja |
| Bestätigen, Abo beenden | nur mit gültigem Token | Beenden auch über das eigene Konto | – | – | ja |
| Eigene Abos sehen | nein | ja, nur bei bestätigter eigener Adresse | – | – | – |
| Zahl der Empfänger, Stand der Hinweise | nein | nein | nur eigene Events, nur Zahlen | ja | ja |
| E-Mail-Adressen der Gäste | nein | nein | **nie** | gekürzt (`FDB-13`) | ja |
| Versand auslösen | nein | nein | nur „sofort senden“ für eigene Hinweise | erneut senden, mit derselben Prüfung | ja |

## 4. Slices

Reihenfolge wie vorgegeben, das Änderungsabo zuletzt. Kalender (3.5) und Merken im Browser (3.6) hängen nicht am Versand. Sie dürfen vorgezogen werden, falls AWS-Zugang oder Freigaben fehlen.

```
3.1 Versandweg → 3.2 Follow → 3.3 Hinweise planen → 3.4 Hinweise senden → 3.9 Änderungsabo → 3.10 Gate
3.5 Kalender (unabhängig)
3.6 Merken → 3.7 Besucher-Login (Abo-Liste braucht 3.2)
3.8 Zählungen (Abo-Zahl braucht 3.2)
```

Für jeden Slice gilt: Migration erst nach Merge und ausdrücklichem „Ja“ auf Dev; RLS-Tests in `supabase/tests/`; Abweichungsliste vor dem Bauen; Bildvergleich mit dem Frame; Texte in beiden Sprachen mit Katalog-ID; Ladezustände nach UX-27.

### 3.1 Versandweg und Rückmeldungen von SES
- **Ziel:** Eine Mail an einen Gast geht kontrolliert raus. Bounces und Beschwerden kommen zurück und stoppen weiteren Versand.
- **Frames:** `FDB-13`, `13b` bis `e` (Founder, Mails nicht übergeben), nur der Teil Mails.
- **Datenbank und Rechte:** `contacts`, `deliveries`, `mail_events`; Funktionen zum Übernehmen und Abschließen eines Versands nur für `service_role`. Hauptschalter je Mailart, Standard „aus“. Auf Dev zusätzlich eine Liste erlaubter Empfänger.
- **Texte:** keine für Gäste.
- **Tests:** Dienst mit Attrappe statt SES (Annahme, Ablehnung, Drosselung, Zeitüberschreitung); zwei gleichzeitige Läufe senden einmal; gefälschte und wiederholte SNS-Nachricht; `anon` und `authenticated` erreichen nichts.
- **Abnahme:** Testmail an ein eigenes Postfach. Die SES-Simulatoradressen für Bounce und Beschwerde führen zur Sperre des Kontakts. Schalter aus heißt: nichts geht raus.
- **Abhängigkeiten:** AWS-Einrichtung durch den Founder.

### 3.2 Follow, Bestätigung, Abmeldung
- **Ziel:** Folgen, bestätigen und beenden, ohne Konto.
- **Frames:** `FOL-01a` bis `c`, `02a` bis `c`, `03a` bis `c`; `VWL-01a`/`b`, `02`, `03`; Einstiege `PUB-06a`/`b` und der Textlink auf `PUB-01`; `MAIL-13`. Fehlend: Bestätigungsseite mit Taste (`AB-01`).
- **Datenbank und Rechte:** `subscriptions`, `confirmations`, `request_limits`. Höchstens ein offenes oder aktives Abo je Kontakt und Ziel. Alte Bestätigungslinks reaktivieren nichts [B] (v0.3 §10, P31).
- **Texte:** Einwilligung aus `FOL-01a`, `Z14g`, `MAIL-13`, `MF-GUEST`; neue Katalog-IDs für die Seitentexte. Die Fassung der Einwilligung wird mit dem Abo gespeichert.
- **Tests:** P30 bis P32; gleiche Antwort bei bekannter und unbekannter Adresse; vierte Mail in einer Stunde geht nicht raus; Aufruf des Links allein ändert nichts; Token steht in keinem Log und keiner URL, die der Server sieht; Löschlauf nach 7 Tagen.
- **Abnahme:** Auf dem Handy folgen, bestätigen, Link ein zweites Mal öffnen, abmelden, wieder folgen.
- **Abhängigkeiten:** 3.1.

### 3.3 Hinweise planen und beim Organizer zeigen
- **Ziel:** Jede wichtige Änderung erzeugt genau einen geplanten Hinweis. Der Organizer sieht vorher Zeitpunkt und Zahl der Empfänger. Noch kein Versand.
- **Frames:** `HNW-01a` bis `h`, `02a` bis `c`, `03a` bis `c`, `HLP-01a`; dazu die Follower-Sätze und „sofort senden“ in `EVB-03a`, `EVB-05`, `EVV-01` bis `06`, `EVA-01`/`02`, `EVM-01a`/`b`. Fehlend: Hinweis auf die Ankündigung neuer Events (`AB-03`).
- **Datenbank und Rechte:** `notices`, Trigger auf `events`, Zeitfunktion, Funktionen für Vorschau, Verlauf und „sofort senden“ (prüfen `owns_event`). **Bestehende Events werden bei der Migration als schon angekündigt markiert**, sonst ginge beim ersten Lauf eine Ankündigung für alle alten Events raus.
- **Texte:** `Z13`, Texte der Frames.
- **Tests:** Zeitregel als Tabelle (Sommer- und Winterzeit, 09:50 Uhr, 21:50 Uhr, vorgezogener Termin, zweite Änderung am selben Tag); zurückgenommene Änderung; Absage ersetzt Änderung; alle sieben Datenbankwege erzeugen den richtigen Hinweis; Textänderung erzeugt keinen.
- **Abnahme:** Der Founder ändert, verschiebt, sagt ab und nimmt zurück. Vorschau, Ergebnisseite und Verlauf nennen denselben Zeitpunkt.
- **Abhängigkeiten:** 3.2; Entscheidungen 2 und 3.

### 3.4 Hinweise senden
- **Ziel:** Geplante Hinweise gehen pünktlich, einmal und nur an Berechtigte raus.
- **Frames:** `MAIL-08a` bis `d`, `MAIL-14`; Zustände „Übergeben“ und „Nicht übergeben“ in `HNW-03`; erneutes Senden in `FDB-13b`/`e`.
- **Datenbank und Rechte:** `told_states`, Funktion „eine Lieferung übernehmen“ mit der Prüfung aus `VERSAND.md` §6.
- **Texte:** Mails in der Sprache des Abos, mit Nur-Text-Fassung. `MAIL-14` höchstens fünf Events, dann „und n weitere“ [B] (W3-21).
- **Tests:** P33 bis P38, P43 bis P46; Abmeldung während der Warteschlange; Abbruch zwischen Übernahme und Ergebnis führt zu „ungeklärt“ und nie zu einer zweiten Mail; 200 Empfänger mit Drosselung.
- **Abnahme:** Verschieben, Ort ändern, Absagen und zwei neue Events an Testpostfächer bei GMX, web.de, Gmail und Outlook. Jede Mail kommt einmal, mit richtigem Stand und funktionierender Abmeldung.
- **Abhängigkeiten:** 3.3.

### 3.5 Kalenderdatei
- **Ziel:** Einen festen Termin als `.ics` laden.
- **Frames:** `KAL-01` bis `04`, Einstieg auf `PUB-01`.
- **Datenbank und Rechte:** keine Änderung, liest `public_events`.
- **Texte:** Frames. Kein Versprechen einer Aktualisierung [B] (VISIT-02).
- **Tests:** `Europe/Berlin` mit Zeitzonenangabe; Ende nach Mitternacht; unbekanntes Ende ohne erfundenes Ende; Sonderzeichen und Zeilenumbrüche; abgesagt, wartend und vorbei ohne Datei.
- **Abnahme:** Datei öffnet mit richtiger Zeit in Apple Kalender, Google Kalender und Outlook.
- **Abhängigkeiten:** keine.

### 3.6 Merken im Browser und Gäste-Kopfzeile
- **Ziel:** Merken ohne Konto, mit Liste.
- **Frames:** `NAV-01a` bis `d`, `PUB-01p`, `GST-01c`/`d`, Eventzeilen `PUB-06c`/`d`.
- **Datenbank und Rechte:** keine Tabelle. Im Browser stehen nur Event-Kennungen und Zeitpunkte. Die Anzeige liest `public_events`.
- **Texte:** Wörterbuch vom 14.12.: „Merken“, „Gemerkt“, „Merkliste“.
- **Tests:** keine Dublette; voller oder gesperrter Browserspeicher; abgesagt, verschoben, vorbei; zurückgenommenes Event ohne Details.
- **Abnahme:** Merken und Entfernen auf dem Handy; die Zahl in der Kopfzeile stimmt.
- **Abhängigkeiten:** keine. Die Eventzeile im Profil ist heute ein einziger Link und wird dafür umgebaut (`AB-14`).

### 3.7 Besucher-Login, Merkliste auf allen Geräten, Abos verwalten
- **Ziel:** Mit E-Mail-Code anmelden, Merkliste übernehmen, eigene Abos sehen und beenden.
- **Frames:** `MRK-02a` bis `c`, `03a` bis `d`, `04a`/`b`; `GST-01a`, `b`, `e` bis `h`; `VWL-04a`, `05`; `MAIL-12`.
- **Datenbank und Rechte:** `saved_events` mit RLS auf `auth.uid()`; Abos über Funktionen, die die bestätigte Adresse aus `auth.users` lesen, nie aus der Anfrage. Ein Gast bekommt keine Organizerrechte [B] (ACCESS-04, D01).
- **Code:** `safeNextPath` erlaubt heute nur `/organizer` und wird um `/me` erweitert, mit denselben Prüfungen gegen fremde Ziele.
- **Texte:** `MRK`, `GST`. Eine gemeinsame, neutrale Code-Mail für Gäste und Organizer [V] (`AB-09`).
- **Tests:** D01, D11; Übernahme ohne Dubletten; fremde Merkliste und fremde Abos nicht lesbar; Umleitung auf fremde Adressen abgewiesen; Organizer und Gast im selben Konto.
- **Abnahme:** Am Handy merken, am Laptop anmelden, dieselbe Liste sehen, ein Abo beenden.
- **Abhängigkeiten:** 3.6; 3.2 für die Abo-Liste. Limits der Anmeldung prüfen (`VERSAND.md` §8).

### 3.8 Zählungen
- **Ziel:** Aufrufe, Ticketlink-Klicks und bestätigte Abos, ohne Personenbezug [B] (DIST-01, Delta v0.4 §12).
- **Frames:** `FDB-11` für den Founder. **Für Organizer gibt es keinen Frame** (`AB-04`).
- **Datenbank und Rechte:** nur Tagessummen, keine einzelnen Ereignisse, keine IP, kein Cookie. Schreiben nur über eine Funktion, die Ziel und Art prüft.
- **Texte:** „Aufrufe“, nie „Besucher“. Eine Messlücke ist nicht null.
- **Tests:** Vorschau und angemeldeter Eigentümer zählen nicht; bekannte Bots und Linkvorschauen zählen nicht; Tageswechsel in Berliner Zeit; unbekanntes Event wird abgewiesen.
- **Abnahme:** Drei Aufrufe und ein Klick erscheinen richtig; das eigene Ansehen zählt nicht.
- **Abhängigkeiten:** 3.2 für die Abo-Zahl; Entscheidung 7.

### 3.9 Änderungsabo für ein Event
- **Ziel:** Nur Änderungen eines Events abonnieren.
- **Frames:** `FOL-11` bis `13`, `11b`/`c`, `VWL-06a`/`b`, Karte auf `PUB-01`, `MAIL-13b`.
- **Datenbank und Rechte:** nutzt `subscriptions` mit Ziel „Event“. Endet mit dem Event [B] (10.11.2026); bei offenem Ersatztermin bleibt es bestehen [B] (Delta v0.4 §11, D10).
- **Texte:** Einwilligung aus `FOL-11`; eigene Fußzeile in `MAIL-08`.
- **Tests:** Wer folgt und abonniert, bekommt eine Mail; Beenden des einen Abos lässt das andere bestehen; Ende ohne bekannte Endzeit.
- **Abnahme:** Event-Abo abschließen, Event verschieben, genau eine Mail; nach dem Event ist das Abo beendet.
- **Abhängigkeiten:** 3.4.

### 3.10 Gate
- Durchlauf mit echten Postfächern; Löschläufe geprüft; Hauptschalter und erneutes Senden geprüft; Datenschutztext gegen den gebauten Stand abgeglichen; `docs/STATUS.md`, Matrix, Flow-Karte und Katalog nachgezogen.

## 5. Abdeckung der Anforderungen

| Anforderung | Slices | Rest nach Welle 3 |
|---|---|---|
| FOLLOW-01 | 3.1, 3.2, 3.7 | Verwaltung über zeitlich begrenzten Link (Q32) ist durch die Entscheidung vom 10.11. ersetzt: Abmeldelink je Abo plus Login |
| FOLLOW-02 | 3.3, 3.4 | Venue-Follower in Welle 5 |
| FOLLOW-03 | 3.9 | – |
| VISIT-01, VISIT-02 | 3.6, 3.7, 3.5 | – |
| ACCESS-04 | 3.7 | Besucherzugang selbst löschen: kein Frame, in der Alpha über Support (`AB-12`) |
| DIST-01 (Free) | 3.8 | Plus-Teil nicht in der Alpha |
| DEL-01 | je Slice für die eigenen Daten | Entwürfe (90 Tage), Backups und Kontolöschung gehören zum Öffnungsblock |

## 6. Entscheidungen des Founders

| Nr. | Frage | Empfehlung |
|---|---|---|
| 1 | Welle 3 so freigeben, samt Ergänzung der fehlenden Frames durch Claude vor „Ready for dev“? | Ja, alle Frames in einem Durchgang freigeben |
| 2 | Versandregel vom 09.11. schärfen? Sie lässt Hinweise in drei Fällen zu spät raus (`VERSAND.md` §3) | Ja: früherer von altem und neuem Beginn zählt; sofort auch bei weniger als 6 Stunden zwischen 10:00 Uhr und Beginn; die 24-Stunden-Bremse gilt nur für freiwilliges „sofort senden“ |
| 3 | Wer bekommt Änderungen: alle aktuellen Follower oder nur wer die Ankündigung bekam (Q33)? Und geht auch beim Wiedereröffnen ein Hinweis raus? | Alle aktuellen Follower, das sagt der Einwilligungstext zu. Beim Wiedereröffnen ja |
| 4 | Darf der Ein-Klick-Abmeldelink für Mailprogramme ein Token in der Adresse tragen? Ausnahme von `AGENTS.md` | Ja, nur für das Beenden genau dieses einen Abos |
| 5 | Eigener Versanddienst mit SES-API und eigener Absender-Subdomain für Hinweise? | Ja. Schützt die Anmeldemails, wenn Hinweise als Spam gemeldet werden |
| 6 | Aufbewahrung der Nachweise und die Aussagen „Systemmail“ und „keine Werbung“ | Fristen aus `VERSAND.md` §9 als Arbeitswert, beides in die Rechtsprüfung geben |
| 7 | Wo sehen Organizer ihre Zahlen? | Drei Zahlen in der Eventverwaltung und die Abo-Zahl auf der Startseite, keine eigene Seite |

## 7. Nicht geprüft

Einstellungen in Amplify, AWS, SES und Supabase Auth (Limits, Unterdrückungsliste, DNS); Notion; Mobil-Frames nur nach Name und Status, Texte aus den Desktop-Frames; Zustellung bei echten Anbietern. Als Bild angesehen: `HNW-01e`, `FOL-03a`, `FDB-11`, `PUB-06a`, `MAIL-08a`, `PUB-01a` (Desktop).
