# Spanisch-App: erst raten, später abrufen, Ton bei richtiger Antwort

Stand 30.11.2026. Baut auf `2026-11-26-spanisch-app-lernmethoden-design.md` auf und ersetzt dort die Regel "erster Abruf frühestens 3 Aufgaben nach der Einführung" (`FIRST_RETRIEVAL_GAP`) und die reine Leseeinführung.

## Anlass und Absicht

Gunnar am 30.11.2026 (wörtlich, gekürzt): "da steht das Wort, das kommt da mit Ton und dann steht da direkt, was das auf Deutsch heisst und dann soll ich es wieder eingeben. Das ist doch 0,0 Lernen, das ist doch einfach nur Wiedergeben, was da steht." Er hat den Vorschlag angenommen, (1) neue Wörter zuerst hören und raten zu lassen und erst dann aufzulösen und (2) den ersten echten Abruf deutlich weiter weg zu legen. Zusätzlich: "Ich will auch noch einen Sound haben, wenn es richtig ist, so wie Duolingo, aber der soll nicht so nervig sein."

Befund im Bestand: Die Lücke von 3 Aufgaben besteht oft nur aus weiteren Einführungen. Der Abruf kommt dann aus dem Kurzzeitgedächtnis und ist Abschreiben mit Pause.

## Forschungsgrundlage

- **Pretesting / errorful generation**: Wer vor dem Lernen rät, behält die danach gezeigte Lösung besser, auch wenn die Vermutung falsch war (Kornell, Hays und Bjork 2009, JEP:LMC 35, 989 bis 998; Richland, Kornell und Kao 2009, JEP:Applied 15, 243 bis 257). Auch Auswahl-Vortests wirken (Little und Bjork 2016).
- **Ersten Abruf verzögern**: Karpicke und Roediger 2007, schon Grundlage der Spec vom 26.11. Ein Abruf nach wenigen Sekunden kommt aus dem Arbeitsgedächtnis und festigt kaum.
- **Retrieval-Effort**: schwere, aber erfolgreiche Abrufe festigen mehr (Pyc und Rawson 2009).

## Ziele

1. Ein neues Wort, eine neue Wendung oder ein neuer Satz wird zuerst als Ratefrage gezeigt: Spanisch (Text und Ton), dazu vier deutsche Bedeutungen zur Wahl. Erst nach der Wahl kommt die Auflösung mit allem, was die Einführung heute zeigt.
2. Der erste echte Abruf jedes in dieser Runde eingeführten Items steht am Ende der Runde, nach allen Wiederholungen und nach der Höraufgabe (Dialog oder Chile-Clip).
3. Bei jeder richtig gewerteten Antwort erklingt ein kurzer, leiser Bestätigungston. Er lässt sich in den Einstellungen abschalten.

## Nicht-Ziele

- Keine neue Ereignisart. Die Ratefrage erzeugt kein Ereignis und keine FSRS-Bewertung, wie die Einführung heute.
- Kein Verschieben des ersten Abrufs in die nächste Sitzung. Das bräuchte ein Ereignis "eingeführt" samt Abgleich über das Gist; der Nutzen gegenüber dem Rundenende ist klein, weil FSRS den nächsten Abruf ohnehin Tage später ansetzt.
- Hörpaare (`kind: 'pair'`) und Grammatik bleiben, wie sie sind. Hörpaare haben keine deutsche Bedeutung zum Raten, Grammatik hat keine Einführung.
- Kein Ton bei falschen Antworten, keine weiteren Töne (Rundenende, Serien).

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)

- Die Ratefrage fühlt sich wie eine Prüfung an: rotes "Nicht ganz", Fehlerzählung oder ein Einfluss auf Fortschritt oder Rundenende-Zahlen. Falsch raten ist erwünscht und wird neutral aufgelöst.
- Der Ton nervt: laut, lang, verspielt, bei jedem Tastendruck, oder er überlagert die Sprachausgabe.
- Der Ton ist eine Nachbildung des Duolingo-Tons. Er wird selbst erzeugt und klingt eigenständig.
- Der erste Abruf kommt wieder kurz nach der Einführung, zum Beispiel weil eine Runde nur aus neuen Items besteht und die Abrufe dann doch eingestreut werden. Ausgenommen ist der Randfall einer Runde mit nur ein oder zwei neuen Items und sonst nichts (Ende einer Situation ohne fällige Wiederholungen und ohne Höraufgabe): Dort steht der Block trotzdem am Ende, ohne Zusatzregel (Entscheidung des Entwurfs, selten und harmlos).

## Verhalten im Einzelnen

### Ratefrage (Aufgabe `intro`)

Gilt für `word`, `phrase` und `sentence`, auch für Items mit `produce: false`.

1. Anzeige: Hinweis "Neu. Was könnte das heißen?", die spanische Form groß, Ton mit Autoplay (wie heute), vier Bedeutungen als Auswahl. Die Optionen kommen aus `choiceOptions` (richtige plus drei Ablenker, gleiche Art zuerst). Ziffern 1 bis 4 und Klick wie bei `ChoiceBase`.
2. Nach der Wahl: Die richtige Option wird hervorgehoben, eine falsch gewählte gedämpft markiert, nicht rot. Text bei Treffer "Gut geraten.", sonst "Das heißt:" (Entscheidung des Entwurfs, siehe unten). Darunter erscheint der vollständige heutige Einführungsinhalt: deutsche Bedeutung, Notiz, Chile-Hinweis, Beispiele mit Ton. Dann "Weiter".
3. Kein Ereignis, keine Bewertung, kein Ton. "Kann ich schon" bleibt auf der Aufgabe möglich, wie heute.
4. Hörpaare behalten die heutige Einführung unverändert.

### Platz des ersten Abrufs

- In `buildRound` kommen alle ersten Abrufe der Runde als Block ans Ende der Aufgabenliste, in der Reihenfolge ihrer Einführungen, hinter die Höraufgabe.
- `FIRST_RETRIEVAL_GAP`, `placeFirstRetrievals` und `leaveRoomForRetrievals` entfallen. Wiederholungen und Einführungen werden weiter mit `interleave` gemischt.
- Der Dialog-Ersatz für einen nicht abspielbaren Clip (`fallback`) funktioniert weiter, unabhängig von der Position.
- Bricht Gunnar die Runde vor dem Abrufblock ab, entsteht für die nicht abgerufenen Items kein Ereignis, sie kommen in der nächsten Runde erneut als Ratefrage. Das ist so gewollt (Entscheidung des Entwurfs).
- Die Form des ersten Abrufs bleibt `retrievalForm` (tippen, bei nur Verstehen hören).

### Bestätigungston

- Erklingt, wenn eine Antwort in einer Lernrunde als richtig gewertet wird: Verdikt `correct`, `accent` oder `typo` aus Auswahl, Tippen, Sprechen mit Spracherkennung, Grammatik und Chile-Clip. Nicht bei der Ratefrage, nicht beim Dialog (dessen "correct" heißt nur angehört), nicht bei "Kann ich schon", nicht bei der Selbstbewertung "Klang gleich" in `Speak.tsx` (kein geprüftes Ergebnis, und die nächste Aufgabe startet sofort mit Ton), nicht im Einstufungstest (`Placement.tsx`, bis zu 150 Fragen). Ausgelöst wird er deshalb zentral in `Round` (bei `answered`), nicht in `ChoiceBase`; wie `Speak` die Selbstbewertung als still kennzeichnet, entscheidet der Bauende.
- Kein Überlagern der Sprachausgabe: Startet als Reaktion auf eine richtige Antwort eine Ansage per Autoplay (zum Beispiel die Rückmeldung in `TypeBox.tsx`), beginnt sie erst nach dem Ton, etwa 300 ms verzögert. Ohne Ton (abgeschaltet oder falsche Antwort) startet sie wie heute sofort.
- Zeitpunkt: in dem Moment, in dem die Bewertung feststeht (dort, wo heute `onAnswered` feuert), einmal je Aufgabe.
- Klang (Entscheidung des Entwurfs, Feinabstimmung dem Bauenden überlassen): per Web Audio API erzeugt, keine Audiodatei. Zwei kurze weiche Töne aufwärts (etwa große Terz, im Bereich 660 bis 990 Hz), Sinus oder Dreieck mit schnellem Einschwingen und kurzem Ausklingen, zusammen höchstens etwa 250 ms, deutlich leiser als die Sprachausgabe (Spitzenpegel als Richtwert 0,15 bis 0,2).
- Der AudioContext entsteht erst bei der ersten Nutzergeste und wird wiederverwendet. Auf iOS muss er nach einer Geste fortgesetzt werden (`resume()`). Fehlt Web Audio oder schlägt etwas fehl, bleibt es still, ohne Fehler.
- Einstellung: neues Feld `successSound?: boolean` in `Settings`, fehlend heißt an. In der Einstellungsseite ein Schalter "Ton bei richtiger Antwort", im Stil der übrigen Einstellungen. Wird nur lokal gespeichert, wie `voiceSpeedNew`.
- In Tests (jsdom ohne AudioContext) still und ohne Fehler.

## Gestaltung

Jede sichtbare Änderung (Ratefrage, Auflösung, Schalter) wird mit dem Skill `design-taste-frontend` gebaut und geprüft, im bestehenden Stil der App (`src/ui/theme.css`, Optionsflächen wie in `ChoiceBase`). Kein Claude-Standard-Look (keine Pillen, kein Orange, keine Pfirsich-Kästen, keine gesperrten Dachzeilen). Screenshots nie ins Repo.

## Tests

- `tests/engine/round.test.ts`: die Erwartungen zur 3er-Lücke durch die neue Regel ersetzen. Abrufe stehen am Ende, in Einführungsreihenfolge, hinter der Höraufgabe; das gilt auch für eine Runde nur aus neuen Items und für eine Runde mit Wiederholungen.
- UI-Test für die Ratefrage: Auswahl vor der Auflösung, keine Aufzeichnung, Auflösung zeigt Bedeutung und Beispiele, neutrale Texte bei falscher Wahl.
- UI-Test für den Ton: wird bei richtiger Antwort einmal ausgelöst, bei falscher nicht, bei abgeschalteter Einstellung nicht, bei der Ratefrage nicht (Tonerzeugung als austauschbare Funktion, damit sie im Test beobachtbar ist).
- Bestehende Tests bleiben grün, auch in GitHub Actions (siehe CI-Falle mit Preact-Cleanups in `tests/setup.ts`).

## Dem Bauenden überlassen

Aufteilung in Komponenten (eigene Ratekomponente oder Erweiterung von `ChoiceBase` um neutrale Texte), genaue Tonhöhen und Hüllkurve innerhalb der Grenzen oben, Ort des Ton-Moduls.

## Entscheidungen des Entwurfs (nicht von Gunnar)

- Raten per Auswahl aus vier Bedeutungen statt freiem Eintippen: Raten ohne Vorwissen per Tippen wäre zäh und schwer zu werten, Auswahl-Vortests sind belegt, und Ablenker aus derselben Situation machen das Raten sinnvoll.
- Abrufblock hinter der Höraufgabe, damit die Lücke möglichst groß ist.
- Kein Abruf in der nächsten Sitzung, siehe Nicht-Ziele.
- Ton nur bei richtiger Antwort, mit Schalter, standardmäßig an.
- Texte "Neu. Was könnte das heißen?", "Gut geraten.", "Das heißt:".
