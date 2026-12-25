# Welle 3 — Versand, Datenschutz und Selbstprüfung

**Stand:** 2026-12-25. Teil von [`PLAN.md`](PLAN.md). **[B]** beschlossen, **[V]** Vorschlag, **[O]** offen. Keine Rechtsberatung.

## 1. Welche Mails

| Mail | Auslöser | Einwilligung | Abmeldelink |
|---|---|---|---|
| `MAIL-12` Code | Gast fordert ihn an | nicht nötig, Antwort auf Anfrage | nein |
| `MAIL-13`/`13b` Bestätigung | Gast fordert sie an | wird damit eingeholt | nein |
| `MAIL-08a` bis `d` Änderung, Absage | Organizer ändert den öffentlichen Stand | bestätigtes Abo | ja |
| `MAIL-14` neue Events | Event wird erstmals öffentlich | bestätigter Follow | ja |

Etwas anderes geht nicht raus [B] (`AGENTS.md`, 05.11. und 09.11.2026).

## 2. Einwilligung

- Zweistufig: Anfrage, dann Klick **und Taste** auf der Bestätigungsseite. Der Aufruf des Links allein ändert nichts, weil Mail-Scanner Links öffnen [B] (UX-Review W3, Hinweise für den Bau). Der Frame dafür fehlt (`AB-01`).
- Gespeichert werden Textfassung, Sprache, Zeitpunkt von Anfrage und Bestätigung sowie die SES-Kennung der Bestätigungsmail [V]. Die Datenschutzkonferenz verlangt, dass der genaue Wortlaut nachweisbar ist. Eine gespeicherte IP-Adresse genügt ihr als Beleg nicht, deshalb wird keine gespeichert. Quelle: [Orientierungshilfe Direktwerbung, Februar 2022](https://datenschutzkonferenz-online.de/media/oh/OH-Werbung_Februar%202022_final.pdf), Abschnitt 3.3 (automatisch zusammengefasst gelesen, vor der Freigabe am Original prüfen).
- Ein Abo gilt für genau ein Ziel und einen Zweck. Merken und Anmelden erzeugen kein Abo [B] (Delta v0.4 §4, §5).
- **Bestätigungstoken:** zufällig, 48 Stunden gültig [B] (10.11.2026), einmal nutzbar, nur als Hash gespeichert.
- **Abmeldetoken:** Die Notiz „nur als Hash speichern, ohne Ablauf“ (Flow-Karte, UX-Review) geht so nicht auf. Der Link steht in **jeder** Mail und müsste aus dem Hash zurückgerechnet werden. Vorschlag: Die Datenbank leitet das Token aus der Abo-Kennung und einem Geheimnis im Vault ab (HMAC mit Schlüsselversion). Gespeichert wird nichts, der Link gilt dauerhaft, ein Datenbankleck allein reicht nicht zum Fälschen.
- Beide Token stehen im Fragment (`#…`) und erreichen den Server nur im Body [V] (Flow-Karte, 10.11.).

## 3. Zeitfenster

**Beschlossen am 09.11.2026, 11:52** (`docs/archive/STATUS-bis-2026-12-14.md`, Zeile 119): 10:00 Uhr Europe/Berlin gesammelt; unter 24 Stunden bis zum **bisherigen** Beginn automatisch nach 15 Minuten; sonst freiwillig „sofort senden“; ein Sofort-Hinweis je Event in 24 Stunden; Ruhe von 22:00 bis 07:00 Uhr, außer der Termin liegt davor. Die Zahlen sind Arbeitswerte. Die ältere Regel aus v0.3 §10 (Änderungen immer nach 15 Minuten, Absagen sofort) ist damit ersetzt.

**Drei Lücken.** Ich habe die Regel in einem Wegwerfskript durchgerechnet: jede halbe Stunde eines Tages gegen Termine in 1 bis 72 Stunden, je 3.456 Kombinationen. Das sind Rasterfälle, keine Wahrscheinlichkeiten.

| Fall | Beispiel | Kombinationen, in denen der Hinweis erst zum oder nach dem Beginn geht: heute | mit Vorschlag |
|---|---|---|---|
| Event wird **vorgezogen** | Änderung um 00:00 Uhr auf 02:40 Uhr, Hinweis erst 07:00 Uhr | 980 | 0 |
| **Zweite Änderung** innerhalb von 24 Stunden | Beginn heute Abend, zweite Änderung landet bei 10:00 Uhr morgen | 576 | 0 |
| Beginn **kurz nach 10:00 Uhr** des Folgetags | Änderung Mo 10:00, Beginn Di 10:00, Hinweis Di 10:00 | 1, dazu 32 mit unter 3 Stunden Vorlauf trotz mehr als 6 Stunden Zeit | 0, dazu 21 |

Die verbleibenden knappen Fälle entstehen durch die Nachtruhe.

**Vorschlag [V], Entscheidung 2**
1. Maßgeblich ist der **frühere** von bisherigem und neuem Beginn.
2. Sofort (15 Minuten) gilt bei weniger als 24 Stunden bis zum Beginn **oder** weniger als 6 Stunden zwischen dem nächsten 10:00-Uhr-Versand und dem Beginn.
3. Die Bremse „einmal in 24 Stunden“ gilt nur für freiwilliges „sofort senden“. Dringende Hinweise gehen immer, gebündelt im festen 15-Minuten-Fenster und mit einer Obergrenze von drei je Event und Tag (Arbeitswert). Absagen sind ausgenommen; das steht schon in `HLP-01a`.
4. Änderungen nach 09:45 Uhr bekommen trotzdem ihre 15 Minuten Puffer, der Sammelversand läuft für sie also ein paar Minuten nach 10:00 Uhr.
5. Ein spätester Zeitpunkt je Hinweis: Absage und Ankündigung bis zum Beginn, Änderung bis zum neuen Beginn. Danach wird nicht mehr gesendet, der Verlauf sagt „Nicht gesendet“.

Folge für die Frames: `HNW-01d` und `HLP-01a` brauchen einen angepassten Satz.

**Neue Events (`MAIL-14`) [B]** (v0.3 §10, §16): gebündelt um 10:00 Uhr, höchstens eine reguläre Ankündigung je Profil und Tag. Beginnt das Event vor dem nächsten Versand, gilt das 15-Minuten-Fenster. Liegt der Beginn vor Ablauf des Fensters, entfällt die Ankündigung. Nachtruhe gilt auch hier [V].

**Umsetzung:** Gerechnet wird in Berliner Ortszeit und als UTC gespeichert. 10:00 Uhr am Folgetag ist dadurch auch bei der Zeitumstellung richtig (geprüft für 28.03. und 31.10.2027). Die 24-Stunden-Grenze der Ankündigung wird als Kalendertag geführt, sonst fällt am Tag der Umstellung ein Versand aus.

## 4. Wer bekommt was

- **Neues Event:** aktive Follower, je Event und Kontakt genau einmal, auch nach Zurückziehen und Wiederveröffentlichen [B] (Q33, P34).
- **Änderung vor der Ankündigung:** Follower bekommen keine eigene Mail, die Ankündigung trägt den aktuellen Stand [B] (P45).
- **Änderung danach:** Event-Abos und Follower. Q33 begrenzt Follower auf die damaligen Empfänger. Das Review vom 14.12. zählt dagegen „Follower plus Event-Abonnenten“, und `FOL-01a` sagt jedem Follower Hinweise bei Änderungen zu. Vorschlag: alle aktuellen Follower, die vor der Änderung bestätigt haben (Entscheidung 3).
- **Sperre oder Ausblenden durch DISKOE:** keine Mail [B] (`FDB-04a`, `FDB-06c`). Wartende Hinweise entfallen.
- **Wiedereröffnen:** Die Quellen widersprechen sich (`AB-32`). `EVV-06a` kündigt einen Hinweis an, W3-05 hat am 14.12. den Satz dazu aus der Absage-Mail gestrichen, weil ein solcher Hinweis nicht entschieden war. Vorschlag: Hinweis senden. Wer „Abgesagt“ gelesen hat, erfährt sonst nicht, dass das Event stattfindet (Entscheidung 3). `MAIL-08a` passt nur bei neuem Datum. Der Code erlaubt aber dasselbe Datum (`status-actions.ts`, `reopenEvent`); dafür fehlt ein Text (`AB-06`).

## 5. Entdopplung

1. Eine Zeile je Hinweis und Kontakt, in der Datenbank eindeutig. Wer folgt **und** das Event abonniert hat, steht einmal darin. Beide Abos bleiben getrennt [B] (Delta v0.4 §5).
2. Verglichen wird mit dem **zuletzt mitgeteilten Stand je Kontakt**, nicht mit einem Prüfwert des Inhalts. Bei der Folge 20 Uhr, 21 Uhr, 20 Uhr, 21 Uhr hielte ein Inhaltsvergleich die letzte Mail fälschlich für schon gesendet.
3. Entspricht der aktuelle Stand dem zuletzt mitgeteilten, geht nichts raus. So erledigt sich auch die zurückgenommene Änderung.
4. Ein offener Hinweis je Event. Weitere Änderungen aktualisieren ihn, können ihn vorziehen, aber nie nach hinten schieben.

## 6. Prüfung direkt vor der Übergabe

Für **jede einzelne** Mail, unmittelbar vor dem Aufruf von SES und nicht für einen ganzen Stapel. Eine Datenbankfunktion sperrt die Zeile und prüft in einem Schritt:

1. Hauptschalter und Schalter der Mailart sind an; auf Dev steht die Adresse auf der Erlaubnisliste.
2. Abo ist aktiv, Kontakt nicht gesperrt.
3. Profil und Event sind öffentlich, nicht gesperrt oder ausgeblendet. Ausnahme [B]: Absage und Änderung eines schon angekündigten Events trotz Profilpause (P37). Die Pause ist nicht gebaut.
4. Aktueller Stand weicht vom mitgeteilten ab; der späteste Zeitpunkt ist nicht vorbei.
5. Für diesen Hinweis und Kontakt gab es noch keine Übergabe.

Nur dann gibt sie Adresse, aktuellen Inhalt und Abmeldelink heraus und setzt die Zeile auf „in Übergabe“. Zwischen Prüfung und Annahme durch SES bleibt ein Fenster von Sekunden, in dem eine Abmeldung zu spät kommt. Das lässt sich nicht ganz schließen; die Abmeldeseite verspricht deshalb nichts Rückwirkendes.

## 7. Fehlversuche

| Ergebnis | Zustand | Was passiert |
|---|---|---|
| SES nimmt an | übergeben | fertig; nie „zugestellt“ [B] |
| Drosselung, Verbindung kam nicht zustande | wartet | bis zu drei Versuche mit wachsendem Abstand, nie nach dem spätesten Zeitpunkt |
| Adresse oder Inhalt abgelehnt | nicht übergeben | kein neuer Versuch, Founder sieht den Fehlercode |
| Zeitüberschreitung nach dem Absenden oder Abbruch des Dienstes | **ungeklärt** | **kein** automatischer neuer Versuch [B] (P33) |
| Konto bei SES pausiert | alle warten | Hauptschalter aus, Meldung an den Founder |

Das heutige Muster passt dafür nicht: `claim_profile_mail` gibt einen hängenden Versuch nach fünf Minuten wieder frei, ein Organizer könnte eine Mail doppelt bekommen. Bei Systemmails an wenige Organizer ist das vertretbar, bei Followern nicht.

`HNW-03c` sagt „Wir senden erneut. Du musst nichts tun.“ Das stimmt nur, wenn der Founder reagiert. Deshalb gehört die Liste `FDB-13b` in Slice 3.1 und bekommt eine Meldung über Sentry.

## 8. Bounces, Beschwerden und Ruf der Domain

- **Weg:** SES Configuration Set → SNS → Edge Function. Geprüft werden Signatur, Herkunft des Zertifikats und das erwartete Thema. Jede Nachricht zählt einmal. Zugeordnet wird über unsere Lieferungskennung, nicht über die Adresse.
- **Dauerhafter Bounce:** Kontakt gesperrt, Abos bleiben gespeichert. Ein Bounce ist kein Widerruf [B] (v0.3 §10).
- **Beschwerde:** alle Abos dieser Adresse enden [V].
- **Vorübergehender Bounce:** nichts; nach fünf in Folge Sperre [V, Arbeitswert].
- **Risiko Anmeldung:** Anmeldecodes und Hinweise laufen über dasselbe SES-Konto. SES setzt Adressen nach Bounce oder Beschwerde standardmäßig auf eine [Sperrliste für das ganze Konto](https://docs.aws.amazon.com/ses/latest/dg/sending-email-suppression-list.html). Wer einen Hinweis als Spam meldet, bekäme dann auch keinen Anmeldecode mehr. Ein [Configuration Set kann davon abweichen](https://docs.aws.amazon.com/ses/latest/dg/sending-email-suppression-list-config-level.html). Vorschlag: eigenes Set für Hinweise, eigenes für Anmeldemails, Hinweise von einer eigenen Subdomain (Entscheidung 5).
- **Grenzwerte:** Ab 0,1 % Beschwerden oder mehr als 5 % Bounces stellt AWS das Konto unter Prüfung ([Beschwerden](https://docs.aws.amazon.com/ses/latest/dg/reputationdashboardmessages.html), [Bounces](https://docs.aws.amazon.com/ses/latest/DeveloperGuide/monitoring-sender-reputation-pausing-account.html)). Bei 200 Mails genügt dafür rechnerisch eine Beschwerde. Alarm und automatischer Stopp der Hinweise, nicht der Anmeldemails.
- **Kein Öffnungs- und Klicktracking** in SES [B] (Delta v0.4 §12). Es würde auch die Links umschreiben.
- **Ein-Klick-Abmeldung:** [RFC 8058](https://www.rfc-editor.org/rfc/rfc8058.html) verlangt, dass die Adresse alles Nötige enthält. Das Token steht damit in einer URL, die in Zugriffslogs landen kann. Das widerspricht `AGENTS.md` („Tokens nie in URLs, die geloggt werden“). Vorschlag: eigenes Token, das nur dieses Abo beenden kann, keine Adresse zeigt und nichts anderes öffnet (Entscheidung 4). Beim Bau prüfen, ob die DKIM-Signatur von SES beide Kopfzeilen abdeckt.
- **Limits der Anmeldung:** Supabase setzt bei eigenem SMTP [zunächst 30 Anmeldemails pro Stunde](https://supabase.com/docs/guides/auth/auth-smtp) für das ganze Projekt. Prüfungen von Codes zählen [je IP](https://supabase.com/docs/guides/auth/rate-limits); unser Server ruft für alle an, alle teilen sich also seine Adresse. Beide Werte vor 3.7 im Dashboard prüfen und anheben.

## 9. Löschfristen

| Daten | Frist | Stand |
|---|---|---|
| Unbestätigtes Abo, samt Kontakt ohne weiteres Abo | 7 Tage | [B] DEL-01 |
| Bestätigungstoken | 48 Stunden gültig, mit dem Abo gelöscht | [B]/[V] |
| Zähler je Adresse und IP (nur HMAC) | 24 Stunden | [V] |
| Aktives Abo | bis zum Ende; keine Löschung wegen Inaktivität | [B] v0.3 §13 |
| Adresse nach Ende des letzten Abos | sofort entfernen, nur HMAC bleibt für den Nachweis | [V], [O] Recht |
| Einwilligungsnachweis nach Ende | 3 Jahre ab Jahresende | [V], [O] Recht. Die Orientierungshilfe nennt in der Regel drei Jahre |
| Sperre nach Bounce oder Beschwerde (HMAC) | 12 Monate, dann neu prüfen | [V] |
| Lieferungen und SES-Rückmeldungen | 90 Tage, danach nur Summen je Hinweis | [V] |
| „Schon angekündigt“ und mitgeteilter Stand | bis 30 Tage nach dem Event | [V] |
| Merkliste | bis die Person entfernt oder ihr Konto endet | [B] Delta v0.4 §11 |
| Konto, das nie bestätigt wurde | 7 Tage | [V]. Heute legt schon die Code-Anfrage ein Konto an (`shouldCreateUser: true`) |
| Tagessummen | unbefristet, ohne Personenbezug | [V], [O] Recht |

Jeder Slice bringt den Löschlauf für seine Daten mit. **Backup:** Nach einer Wiederherstellung wären beendete Abos wieder aktiv (P41). Deshalb startet jede Umgebung nach einer Wiederherstellung mit ausgeschaltetem Versand. Der Abgleich der zwischenzeitlichen Abmeldungen ist offen und gehört in das Produktions-Runbook, vor der Öffnung.

**Für die Rechtsprüfung [O]:** Fristen für Nachweise; Datenschutztext mit SES, SNS, Merkliste und Zählung; ob „Systemmail“ in `MAIL-14` und „Nur per E-Mail, keine Werbung“ auf `PUB-06a` haltbar sind. Aufsicht und Gerichte fassen Werbung weit (Orientierungshilfe, Abschnitt 1.1); ein Hinweis auf neue Events kann darunterfallen. Die bestätigte Einwilligung bleibt nötig, die Aussage könnte trotzdem falsch sein. Vorschlag: „Du bekommst diese Mail, weil du {Profil} folgst“ und der Satz auf `PUB-06a` entfällt.

## 10. Missbrauchsschutz

| Angriff | Schutz |
|---|---|
| Fremde Adresse mit Bestätigungsmails fluten | 3 je Adresse und Stunde [B], über **alle** Profile und Events zusammen; dazu 6 je Tag [V] |
| Viele Adressen von einer Quelle | 20 je IP und Stunde [V], Köderfeld, Mindestzeit bis zum Absenden, kein fremdes Captcha |
| Herausfinden, ob eine Adresse folgt | immer dieselbe Antwort, Arbeit im Hintergrund, damit auch die Dauer nichts verrät. `FOL-02c` („Zu viele Mails an diese Adresse“) zeigt nur Versuche **dieses** Browsers |
| Wer schon folgt, fragt erneut an | dieselbe Mail `MAIL-13`, der Klick führt zu `FOL-03c` |
| Grenzen durch direkten Aufruf der Datenbank umgehen | Abo-Anfrage ist für `anon` und `authenticated` gesperrt |
| Profilname oder Eventtitel als Spamtext im Betreff | Steuerzeichen, Links und Überlänge entfernen. Wichtig, weil Live-Änderungen ohne neue Prüfung öffentlich werden (06.11.2026) |
| Zählungen hochtreiben | nur Tagessummen, Grenze je IP und Minute; Restrisiko bleibt und wird benannt |

## 11. Widerlegungsversuch

Ich habe den ersten Entwurf angegriffen und danach geändert.

| Angriff | Ergebnis | Änderung |
|---|---|---|
| Bestätigung als Datenbankfunktion für `anon`, wie `invitation_preview` | **Durchgefallen.** Gäbe die Anfrage das Token zurück, könnte jeder fremde Adressen selbst bestätigen; ohne Rückgabe bleiben IP-Grenzen umgehbar | Anfrage nur über den Dienst, Token verlässt ihn nur per Mail |
| Vorhandenen Mailcode in der Edge Function nutzen | **Durchgefallen.** Port 587 ist dort gesperrt | SES-API per HTTPS |
| Abmeldetoken nur als Hash | **Durchgefallen**, siehe §2 | aus Geheimnis abgeleitet |
| Entdopplung über Inhaltsversion (Delta v0.5 §8) | **Durchgefallen** bei hin und her geänderten Terminen | zuletzt mitgeteilter Stand je Kontakt |
| Regel vom 09.11. unverändert bauen | **Durchgefallen**, siehe §3 | Entscheidung 2 |
| Versand sofort nach der Migration einschalten | **Durchgefallen.** Alle bestehenden Events wären „neu“ | Altbestand gilt als angekündigt, Schalter steht auf „aus“ |
| Prüfung je Stapel | **Durchgefallen.** Bei 50 Mails wäre die letzte Prüfung veraltet | Prüfung je Mail |
| Hinweis in jeder Server-Aktion anlegen | **Durchgefallen.** Sieben Wege, einer wird vergessen; Abbruch dazwischen verliert den Hinweis | Trigger in derselben Transaktion |
| „Sofort senden“ als zweiter Aufruf nach der Änderung | **Hält mit Einschränkung.** Scheitert er, bleibt der Hinweis bei 10:00 Uhr | Ergebnisseite liest den echten Zeitpunkt aus der Datenbank und zeigt den Fehlschlag |
| Organizer schließt aus der Zahl auf Personen | **Hält mit Einschränkung.** Bei einem Follower weiß er, dass es einer ist | keine Adressen, keine Zeitpunkte einzelner Abos; Zahl bleibt laut Q32 sichtbar |
| Angemeldeter Gast liest fremde Abos | **Hält.** Adresse kommt aus dem bestätigten Konto | Test gehört zu 3.7 |
| Zugriff auf ein recyceltes Postfach | **Bleibt.** Wer das Postfach hat, sieht Abos und Merkliste | benannt, kein Schutz in der Alpha |
| Tests in der CI decken den Dienst ab | **Durchgefallen.** Die CI startet Supabase ohne Edge Functions | Logik als reine Funktionen in Vitest wie bei `capture-worker`; dazu eine eigene Browser-Testgruppe mit Edge Runtime |
