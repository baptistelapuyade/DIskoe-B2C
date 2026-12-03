# Welle 2 — Messung der Flyer-Auslese (ADR-007)

**Stand:** 2026-12-03. **Gemessen von:** Claude (Läufe, Kosten, Dauer). **Bewertet von:** Founder (Treffer je Feld, an den Originalflyern).
**Aufbau:** 25 Flyer (je ein Bild, kein Text), ein Lauf je Flyer, Dev-Projekt, Edge Function `capture-worker` (Version 7), Modell `gemini-3.5-flash`, Region `europe-west3`, Standard-Denken (kein Limit). Heute war für das Modell der 03.12.2026.

## Ergebnis

Von 175 Feldern hatte die KI bei 125 einen Wert geliefert. **115 davon stimmen (92 %).** 18 von 25 Flyern sind in allen Feldern richtig.

| Feld | Mit Wert | Stimmt | Treffer | Leer richtig | Verpasst |
|---|---|---|---|---|---|
| Titel | 25 | 25 | 100 % | 0 | 0 |
| Format | 20 | 18 | 90 % | 5 | 0 |
| Beginn | 25 | 20 | 80 % | 0 | 0 |
| Ende | 18 | 15 | 83 % | 7 | 0 |
| Ort | 24 | 24 | 100 % | 0 | 1 |
| Preis | 6 | 6 | 100 % | 19 | 0 |
| Zugang | 7 | 7 | 100 % | 18 | 0 |

- **Nichts erfunden:** Bei Preis und Zugang blieb das Feld in allen 37 Fällen leer, in denen der Flyer nichts nennt. „Kostenlos“ kam nur einmal und stand wörtlich auf dem Flyer.
- **Fehler** sitzen fast nur in Datum und Uhrzeit (Beginn 5, Ende 3) und im Format (2). Beginn und Ende waren in 3 Fällen gemeinsam falsch (Flyer 18, 23, 25). Der Founder bewertete Datum und Uhrzeit je Feld zusammen; ein Teil der „falsch“ ist nur die Uhrzeit oder nur das Datum. Die Trefferquote von Datum und Uhrzeit einzeln ist deshalb nicht gemessen und liegt vermutlich höher.
- **Verpasst:** ein Feld (Ort bei Flyer 2).
- **Urteil des Founders:** „gut genug“, es muss nicht perfekt sein; viele Testflyer waren unübersichtlich gestaltet.

### „Bitte prüfen“ (eigene Unsicherheit der KI)

- 9 von 10 falschen Werten waren markiert (der eine unmarkierte war das Format bei Flyer 1).
- Aber auch 39 von 115 richtigen Werten waren markiert (34 %). **Beginn war bei allen 25 Flyern markiert**, die Markierung sagt dort nichts. Ursache zum Teil die Testflyer: Viele Daten liegen in der Vergangenheit (werden immer markiert) oder haben kein Jahr (Jahr wird geschätzt und markiert).
- Offen: Mit Flyern mit künftigem Datum und gedrucktem Jahr ließe sich prüfen, ob die Markierung dann trennt.

### Kosten, Dauer, Verlässlichkeit

| | Wert |
|---|---|
| Tokens (25 erfolgreiche Anfragen) | 114.089 Eingabe, 11.870 Ausgabe, 40.200 Denken |
| Kosten bei Frankfurt-Endpunkt | 0,70 $ gesamt, rund **2,8 US-Cent je Flyer** (1.000 Flyer rund 28 $) |
| Preise | 1,65 $ je Mio. Eingabe, 9,90 $ je Mio. Ausgabe inkl. Denken (nicht-globaler Endpunkt, Google-Preisseite, 03.12.2026) |
| Kostentreiber | Denken: 77 % der Ausgabe-Tokens, rund drei Viertel der Kosten |
| Dauer je Anfrage | Median 15,8 s, Mittel 18,6 s, 90 %-Wert 25,4 s, längste 57,0 s; 3 von 25 über 30 s |
| Timeouts | 5 von 30 Anfragen liefen in das 60-s-Limit und gingen beim zweiten Versuch durch (Flyer 14, 16, 20, 21, 23). Ob Google die abgebrochenen Anfragen berechnet hat, ist nicht geprüft. |
| Fehlgeschlagen / leer | 0 von 25 |
| Verworfene Felder (Format-Prüfung) | 1 (Flyer 14, Feld nicht protokolliert) |

Die Zahlen schließen die 5 Timeouts nicht ein; die Rechnung in Google Billing ist die maßgebliche Zahl.

## Auffälligkeiten (Beobachtungen)

- **Jahr:** Flyer 18 wurde auf 2037 gelegt (Wochentag passte zufällig), Beginn und Ende falsch.
- **Währung:** Das Ergebnisformat kennt keine Währung. „$200“ würde als 200,00 geführt. Bei Flyer 5, 7, 22, 24, 25 betraf das ausländische Preise.
- **Preisspanne:** Flyer 22 mischte Eintritt und Flaschenpreise zu einer Spanne (vom Founder als „stimmt“ bewertet, soweit die Zahlen auf dem Flyer stehen).
- **Wiederkehrend:** Flyer 2 („dienstags und samstags“) wurde auf ein einzelnes Datum gelegt (Beginn falsch). Reihenabo ist nicht Teil der Alpha.

## Grenzen der Messung

- Die Testflyer sind überwiegend internationale Club-Flyer (USA, Mexiko, Dubai, Niederlande …), Englisch und Spanisch, meist Clubnächte. Ausstellungen, Vernissagen, Filmabende und deutsche Flyer fehlen.
- Ein Lauf je Flyer, keine Wiederholung (Streuung nicht gemessen). Ein Bewerter. Nur Bild, kein Text daneben. Flyer mit Datum in der Vergangenheit beeinflussen die „Bitte prüfen“-Auswertung.
- Dauer und Timeouts hängen von der Auslastung bei Google zum Messzeitpunkt ab.

## Vorschläge (keine Entscheidung)

1. **Datum prüfen:** Ein Datum mehr als etwa 18 Monate in der Zukunft ohne gedrucktes Jahr verwerfen oder nur als Alternative führen (Flyer 18).
2. **Denken begrenzen** und die Wirkung auf Qualität, Dauer und Kosten auf denselben 25 Flyern messen; dazu `gemini-3.5-flash-lite` (rund ein Viertel der Kosten) als Vergleich. Der Wechsel auf Flash-Lite geht über das Secret `CAPTURE_MODEL`.
3. **Timeout** bei der Ablaufplanung der Screens berücksichtigen (Warten bis über eine Minute, ein Wiederholungsversuch ist eingebaut); Grenze 60 s prüfen.
4. **Währung** beim Preis entscheiden (Ergebnisformat erweitern oder Preis nur bei Euro übernehmen), bevor Flyer aus dem Ausland geladen werden.
5. Mit 5 bis 10 **deutschen Flyern** unterschiedlicher Formate (Ausstellung, Vernissage, Film) gegenprüfen.

## Rohdaten der Bewertung

Je Flyer eine Zeile: t Titel, f Format, s Beginn, e Ende, p Ort, pr Preis, a Zugang. ok = stimmt, x = stimmt nicht, 0 = leer und richtig, v = verpasst.

```
1 t:ok f:x s:ok e:ok p:ok pr:0 a:0
2 t:ok f:0 s:x e:ok p:v pr:0 a:0
3 t:ok f:0 s:ok e:0 p:ok pr:0 a:0
4 t:ok f:0 s:ok e:ok p:ok pr:0 a:ok
5 t:ok f:ok s:ok e:0 p:ok pr:ok a:0
6 t:ok f:ok s:ok e:ok p:ok pr:0 a:ok
7 t:ok f:ok s:ok e:ok p:ok pr:ok a:0
8 t:ok f:ok s:ok e:ok p:ok pr:0 a:0
9 t:ok f:ok s:ok e:0 p:ok pr:0 a:0
10 t:ok f:ok s:ok e:ok p:ok pr:0 a:0
11 t:ok f:0 s:x e:0 p:ok pr:0 a:0
12 t:ok f:x s:ok e:0 p:ok pr:0 a:0
13 t:ok f:ok s:ok e:ok p:ok pr:0 a:0
14 t:ok f:ok s:ok e:ok p:ok pr:0 a:ok
15 t:ok f:ok s:ok e:0 p:ok pr:0 a:0
16 t:ok f:ok s:ok e:ok p:ok pr:0 a:0
17 t:ok f:ok s:ok e:ok p:ok pr:0 a:0
18 t:ok f:ok s:x e:x p:ok pr:0 a:0
19 t:ok f:ok s:ok e:ok p:ok pr:0 a:ok
20 t:ok f:0 s:ok e:ok p:ok pr:0 a:0
21 t:ok f:ok s:ok e:ok p:ok pr:0 a:0
22 t:ok f:ok s:ok e:0 p:ok pr:ok a:ok
23 t:ok f:ok s:x e:x p:ok pr:ok a:ok
24 t:ok f:ok s:ok e:ok p:ok pr:ok a:ok
25 t:ok f:ok s:x e:x p:ok pr:ok a:0
```
