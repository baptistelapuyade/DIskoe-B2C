# Neuschätzung der Wellen 3 bis 6

**Stand:** 2026-12-25. Grundlage ist das gemessene Tempo der Wellen 1 und 2, nicht die Notion-Schätzung vom 22.10. Voller Alpha-Umfang.

## 1. Gemessen

| | Welle 1 | Welle 2 |
|---|---|---|
| Zeitraum | 11.11. bis 01.12. | 02.12. bis 14.12. |
| Pull Requests | 32 (#53 bis #84), davon 23 mit `feat/` | 29 (#86 bis #114), davon 15 mit `feat/` |
| Tage mit Commits | 12 (4,0 je Woche) | 9 (4,8 je Woche) |
| PRs je aktivem Tag | 2,7 | 3,2 |
| Sitzungszeit aus Commit-Abständen | 33 bis 41 Stunden | 21 bis 25 Stunden |
| Sitzungszeit je PR | 1,0 bis 1,3 Stunden | 0,7 bis 0,9 Stunden |
| Wartezeit eines PR bis zum Merge, Median | 1,6 Stunden | 2,8 Stunden |
| PRs, die länger als 12 Stunden warteten | 10 | 9 |

**So gemessen:** GitHub-API und `git log --all` ohne die automatischen Screenshot-Commits. Sitzungszeit: Abstände zwischen Commits bis 60 bzw. 90 Minuten zählen, je Sitzungsbeginn kommen 20 bzw. 30 Minuten dazu. Das ist eine Näherung. Figma-Arbeit, Reviews und Gespräche ohne Commit fehlen. Vor Welle 1 lagen fünf Tage Design und Dokumentation (05. bis 11.11.), sie sind nicht enthalten.

**Was daraus folgt:** An einem aktiven Tag stecken rund drei Stunden Sitzungszeit. Das Programmieren füllt die Tage nicht. Der Rest geht in Freigaben, Tests und Entscheidungen oder bleibt ohne Commit.

## 2. Annahmen

- Zahl der Funktions-PRs aus dem Umfang geschätzt (Matrix, Delta v0.5, Frames), dann mal 1,4 bis 1,9 für Korrekturen und Doku. So war das Verhältnis in Welle 1 und 2.
- Tempo bleibt zwischen 2,7 und 3,2 PRs je aktivem Tag und 0,7 bis 1,3 Stunden je PR.
- Frames sind fertig und freigegeben, bevor ein Slice beginnt.
- Deine Zeit ist eine **Annahme**, nicht gemessen: 10 bis 15 Minuten je PR, dazu Figma, Tests und Entscheidungen.

## 3. Schätzung

**Bauzeit** ist die Sitzungszeit mit Claude. **Aktive Tage** sind Tage, an denen gebaut wird, im bisherigen Rhythmus. Deine Zeit liegt teils innerhalb dieser Tage.

| Welle | Funktions-PRs | PRs gesamt | Bauzeit | Aktive Tage | Deine Zeit |
|---|---|---|---|---|---|
| 3 Publikum | 22–24 | 31–46 | 22–59 h | 10–17 | 14–26 h |
| 4 Plus-Reservierungstest | 4–5 | 6–10 | 4–12 h | 2–4 | 3–5 h |
| 5 Netzwerk | 22–27 | 31–52 | 22–66 h | 10–20 | 15–28 h |
| 6 Profil-Editor und Gestaltung | 18–22 | 25–43 | 18–54 h | 8–16 | 11–22 h |
| **Wellen 3 bis 6** | **66–78** | **92–151** | **65–192 h** | **29–57** | **43–81 h** |
| Öffnungsblock (steht in keiner Welle) | 12–15 | 17–29 | 12–37 h | 5–11 | 13–24 h |
| **Bis zur Öffnung** | **78–93** | **109–180** | **77–228 h** | **34–67** | **56–105 h** |

Summen aus ungerundeten Werten.

**Öffnungsblock:** Sperren von Profil, Event und Konto (vor der Öffnung Pflicht laut `docs/STATUS.md`), nötige Teile des Founder-Dashboards, Login-Adresse ändern, zugehörige Mails, Produktionsumgebung mit Backup, Löschfristen für Entwürfe, Startseite.

### Deine Zeit im Einzelnen

| | W3 | W4 | W5 | W6 | Öffnung |
|---|---|---|---|---|---|
| PRs ansehen | 5–11 h | 1–2 h | 5–13 h | 4–10 h | 3–7 h |
| Figma-Freigaben | 3–5 h | 1–2 h | 5–8 h | 4–7 h | – |
| Entscheidungen | 1–2 h | – | 2–3 h | 1–2 h | – |
| Einrichtung (AWS, Supabase, DNS) | 2–4 h | – | – | – | 3–5 h |
| Tests und Gate | 3–4 h | 1 h | 3–4 h | 2–3 h | 3–4 h |
| Rechtstexte und Impressum | hier beginnen | – | Artist-Seiten | – | 4–8 h |

Die Rechtsprüfung durch Dritte ist nicht enthalten. Ihre Dauer ist unbekannt und nur durch frühes Anfragen zu verkürzen.

## 4. Größte Risiken je Welle

| Welle | Risiko | Wirkung |
|---|---|---|
| 3 | Zustellung bei GMX und web.de; SES-Konto wird für Anmeldung und Hinweise geteilt | Gate verzögert sich, im schlimmsten Fall sind Anmeldungen betroffen |
| 3 | Neuer Versanddienst mit SNS, erstmals Massenversand | Die Obergrenze gilt eher als die Untergrenze |
| 4 | Einwilligungstext, Schwelle und Frist offen | klein |
| 5 | Frames großteils im alten Stil (`D11`, `D12`, `D15`, `PUB-07` bis `11`) und mit offenen Lücken (L1 bis L4 der Flow-Karte) | Neu zeichnen kostet nach Erfahrung aus Welle 1 mehrere Tage vorher |
| 5 | Datenmodell kennt nur „Veranstalter“. Neue Profiltypen berühren Rechte, öffentliche Seiten und Hinweise | größte Unsicherheit der Schätzung |
| 5 | Seiten über Personen ohne deren Zustimmung | Rechtsprüfung kann den Umfang ändern |
| 6 | `ORG-E`, `D21` und `PUB-13` sind Entwürfe; was Organizer gestalten dürfen, ist offen | Entscheidung vor dem Zeichnen nötig |
| 6 | Kombinationen aus Vorlagen, Farben, Schriften, Modulen und Geräten | viel Sichtprüfung durch dich |
| Öffnung | Rechtstexte, Impressumsdaten, Produktionsfreigabe | blockiert unabhängig vom Code |

## 5. Ist Januar realistisch?

**Nein, nicht mit vollem Umfang.** Bis zur Öffnung sind es 34 bis 67 aktive Tage. Der Januar hat ab dem 4. genau 20 Werktage.

| | Aktive Tage | Rhythmus | Fertig bei Start am 04.01.2027 |
|---|---|---|---|
| Untergrenze | 34 | 4,8 je Woche | Ende Februar |
| Mitte | 51 | 4,4 je Woche | Ende März |
| Obergrenze | 67 | 4,0 je Woche | Ende April |

Ende Januar realistisch: Welle 3 gebaut, möglicherweise Welle 4. Ohne Puffer für Krankheit, Urlaub, Rechtsprüfung und das Neuzeichnen der Wellen 5 und 6.

**Was den Termin am stärksten bestimmt**
1. **Der Umfang der Wellen 5 und 6.** Sie machen gut die Hälfte der aktiven Tage aus.
2. **Freigaben, nicht Programmieren.** Kein Frame der Wellen 3 bis 6 ist „Ready for dev“. Jeder Tag ohne freigegebene Frames oder Entscheidungen verschiebt das Ende um einen Tag.
3. **Rechtstexte.** Sie hängen an Dritten und blockieren die Öffnung auch bei fertigem Code.

**Was hilft, ohne den Umfang zu kürzen [Vorschlag]**
- Frames der Wellen 5 und 6 zeichnen und freigeben, während Welle 3 gebaut wird.
- Rechtstexte und Impressum im Januar anstoßen, nicht am Ende.
- Freigaben bündeln: ein fester Durchgang je Slice.
- Nach Slice 3.4 neu messen. Dann liegt das Tempo für die schwierigste Technik vor, und die Spanne wird enger.
