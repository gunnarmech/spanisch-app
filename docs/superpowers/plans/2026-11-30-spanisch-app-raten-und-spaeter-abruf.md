# Erst raten, später abrufen, Ton bei richtiger Antwort: Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Neue Items werden erst geraten und dann aufgelöst, ihr erster Abruf steht am Rundenende, und richtige Antworten bekommen einen leisen, abschaltbaren Ton.

**Architecture:** `buildRound` hängt die ersten Abrufe als Block ans Ende (hinter die Höraufgabe). `Intro` wird zur Ratefrage mit Auswahl und anschließender Auflösung, ohne Ereignis. Ein kleines Modul `src/media/chime.ts` erzeugt den Ton per Web Audio; ausgelöst wird er zentral in `Round.answered`, abhängig von `settings.successSound`.

**Tech Stack:** TypeScript, Preact 11, Vite, vitest mit jsdom und @testing-library/preact.

**Spec:** `docs/superpowers/specs/2026-11-30-spanisch-app-raten-und-spaeter-abruf-design.md`

## Global Constraints

- Keine neue Ereignisart; Ratefrage erzeugt kein Ereignis.
- Hörpaare und Grammatik unverändert.
- Ton nur bei Verdikt `correct`, `accent`, `typo` in Lernrunden; nicht bei Ratefrage, Dialog, "Kann ich schon", Selbstbewertung "Klang gleich", Einstufung.
- Ton: per Web Audio erzeugt, keine Datei, zwei Töne aufwärts (große Terz, 660 bis 990 Hz), zusammen höchstens etwa 250 ms, Spitzenpegel 0,15 bis 0,2; still und fehlerfrei ohne Web Audio.
- `successSound?: boolean` in `Settings`, fehlend heißt an, nur lokal.
- Texte: "Neu. Was könnte das heißen?", "Gut geraten.", "Das heißt:", Schalter "Ton bei richtiger Antwort".
- Sichtbares mit Skill `design-taste-frontend` bauen und prüfen, bestehender Stil (`src/ui/theme.css`), kein Claude-Standard-Look, Screenshots nie ins Repo.
- Keine Gedankenstriche (— oder –) in Texten, Kommentaren, Commit-Nachrichten.
- Tests müssen auch in GitHub Actions grün sein (Preact-Cleanup-Falle, siehe `tests/setup.ts`).

## Review Focus

1. Runde nur aus neuen Items (Anfang einer Situation): Abrufe dürfen nicht doch eingestreut werden, sie stehen alle hinter allen Ratefragen. Test in Task 1.
2. Doppelklick oder Ziffer plus Klick auf der Ratefrage: nur eine Wahl zählt, kein Ereignis, Weiter genau einmal. Test in Task 2.
3. Ton bei Ziffer-Tastendruck auf eine schon beantwortete Auswahl: kein zweiter Ton. Test in Task 3.
4. iOS: AudioContext erst bei Nutzergeste, `resume()`; ein im Hintergrund suspendierter Kontext darf nicht werfen. Test in Task 3 (Fake-Kontext mit `state: 'suspended'`).
5. Ton abgeschaltet: auch die verzögerte Ansage in `TypeBox` startet sofort. Test in Task 3.

---

### Task 1: Erste Abrufe als Block am Rundenende

**Files:**
- Modify: `src/engine/round.ts` (entfernt `FIRST_RETRIEVAL_GAP`, `placeFirstRetrievals`, `leaveRoomForRetrievals`; ändert das Ende von `buildRound`)
- Test: `tests/engine/round.test.ts` (Tests zur 3er-Lücke ersetzen, Import von `FIRST_RETRIEVAL_GAP` entfernen)

**Interfaces:**
- Produces: `buildRound` liefert `tasks` in der Form `[interleave(reviews, intros/grammar)..., höraufgabe?, ...ersteAbrufe in Einführungsreihenfolge]`. Signatur unverändert. `fallback` unverändert.

- [ ] **Step 1: Tests schreiben** (die bisherigen Lücken-Tests `gapsOk`, "Lücke mindestens 2", "Lücke je 2", Fall A und B, `FIRST_RETRIEVAL_GAP` toBe 3 ersetzen):
  - `'drei neue, keine Wiederholungen: erst alle Einführungen, dann alle Abrufe'`: `tasks.map(t => \`${t.form}:${t.cardId}\`)` gleich `['intro:n0','intro:n1','intro:n2','type:n0','type:n1','type:n2']`.
  - `'zehn neue: sechs Einführungen, danach die sechs Abrufe in gleicher Reihenfolge'`: die letzten 6 Aufgaben sind die Abrufe von n0 bis n5, keine davon `intro`; vor ihnen keine Nicht-Intro-Aufgabe mit `isNew` und Form ungleich `intro`/`grammar`.
  - `'mit Wiederholungen: Abrufe stehen hinter allen Wiederholungen'`: 1 neues Item plus 2 fällige; der Abruf ist die letzte Aufgabe.
  - `'Abrufe stehen hinter der Höraufgabe'`: Situation mit Dialog, der wählbar ist (vorhandenes Muster aus `describe('Dialogwahl')` nutzen) und mindestens einem neuen Item; Index der `dialog`-Aufgabe kleiner als Index jedes ersten Abrufs. Gleiches für einen Clip (Muster aus `describe('Chile-Clips in der Runde')`), dort zusätzlich `fallback` weiterhin gesetzt.
  - Grammatik-Gruppen und Hörpaare: neues Hörpaar bekommt `listen` am Ende; neue Grammatik bleibt eine `grammar`-Aufgabe ohne Abruf am Ende.
- [ ] **Step 2:** `npx vitest run tests/engine/round.test.ts` zeigt die neuen Tests rot.
- [ ] **Step 3:** In `buildRound` die Abrufe aus `checks` (Reihenfolge der `groups`) erst nach dem Einfügen der Höraufgabe an `tasks` anhängen; die drei Hilfen und die Konstante löschen, Kommentare anpassen.
- [ ] **Step 4:** `npx vitest run` komplett grün, `npx tsc --noEmit` ohne Fehler. UI-Tests, die sich auf die alte Reihenfolge stützen (`tests/ui/Round.test.tsx`, `toFirstCheck`), an die neue Reihenfolge anpassen, ohne ihre Aussage zu schwächen.
- [ ] **Step 5:** Commit `feat: erste Abrufe als Block am Rundenende`.

### Task 2: Ratefrage vor der Auflösung

**Files:**
- Modify: `src/ui/tasks/Intro.tsx`
- Modify (falls nötig für neutrale Texte und Markierung): `src/ui/tasks/ChoiceBase.tsx`, `src/ui/theme.css`
- Test: neu `tests/ui/Intro.test.tsx`; anpassen `tests/ui/Round.test.tsx`, `tests/ui/RoundPrefetch.test.tsx` und weitere, die "Neu" oder die Einführung per "Weiter" durchklicken

**Interfaces:**
- Consumes: `choiceOptions(item, situations, situationId)` aus `src/ui/tasks/distractors.ts`, `useRoundEnv()`.
- Produces: `Intro` ruft weiterhin nur `onDone({ verdict: 'correct', ms: 0, usedHint: false })` und nie `onAnswered`. Für Wort, Wendung, Satz gilt: Phase "raten" (Optionen, kein Weiter), Phase "aufgelöst" (Inhalt plus Weiter).

- [ ] **Step 1: Tests schreiben** in `tests/ui/Intro.test.tsx` (Rahmen wie andere Aufgabentests mit `RoundEnvContext`):
  - `'zeigt erst die Ratefrage ohne Bedeutung'`: Text "Neu. Was könnte das heißen?", spanische Form sichtbar, vier Optionen, die deutsche Bedeutung nur als Option (nicht als eigene Zeile `.german`), kein Button "Weiter".
  - `'falsche Wahl: neutral aufgelöst'`: nach Klick auf eine falsche Option "Das heißt:" sichtbar, "Nicht ganz." nicht vorhanden, Bedeutung, Notiz und Beispiele sichtbar, Button "Weiter".
  - `'richtige Wahl: Gut geraten.'`.
  - `'keine Bewertung'`: `onAnswered`-Spy nie aufgerufen; nach "Weiter" `onDone` genau einmal.
  - `'Doppelwahl zählt einmal'`: Klick auf zwei Optionen und Ziffertaste danach ändern die Auflösung nicht.
  - `'Hörpaar unverändert'`: Hörpaar zeigt wie bisher die Liste mit Weiter, ohne Optionen.
- [ ] **Step 2:** Tests laufen rot.
- [ ] **Step 3:** `Intro` umbauen. Für Wort, Wendung, Satz: Optionen einmal per `useState` aus `choiceOptions`; Auswahl per Klick und Ziffer 1 bis 4 wie `ChoiceBase` (diese entweder um neutrale Texte und Markierung erweitern oder eine eigene kleine Variante; die Einstufung und `Listen` dürfen sich dabei nicht ändern). Falsch gewählte Option gedämpft, nicht rot. Ton der Form wie bisher mit Autoplay in Phase "raten". Gestaltung mit `design-taste-frontend` prüfen, bestehende Klassen nutzen.
- [ ] **Step 4:** `npx vitest run` grün, `npx tsc --noEmit` ohne Fehler; die übrigen UI-Tests auf die Ratefrage umstellen (vor "Weiter" eine Option wählen), Aussagen beibehalten.
- [ ] **Step 5:** Im Browser mit `npm run dev` eine Runde mit neuen Items durchspielen (Handybreite und Desktop), Screenshot nur in den Scratchpad, nicht ins Repo.
- [ ] **Step 6:** Commit `feat: neue Items erst raten, dann auflösen`.

### Task 3: Bestätigungston bei richtiger Antwort

**Files:**
- Create: `src/media/chime.ts`
- Modify: `src/store/db.ts` (Feld `successSound?: boolean` mit Kommentar)
- Modify: `src/ui/Round.tsx` (`answered`)
- Modify: `src/ui/tasks/types.ts` (`Answer` um `selfRated?: true`)
- Modify: `src/ui/tasks/Speak.tsx` (`assess` meldet `selfRated: true`)
- Modify: `src/ui/tasks/TypeBox.tsx` und `src/ui/tasks/AudioButton.tsx` (Autoplay-Verzögerung)
- Test: neu `tests/media/chime.test.ts`, neu `tests/ui/chime.test.tsx`

**Interfaces:**
- Produces in `src/media/chime.ts`:
  - `playChime(): void` spielt den Ton, wirft nie.
  - `setChimePlayer(fn: (() => void) | null): void` ersetzt die Tonerzeugung (Tests); `null` stellt die echte wieder her.
  - `CHIME_MS = 250` (Dauer, nach der eine Ansage beginnen darf; die Verzögerung in TypeBox ist `CHIME_MS + 50`).
- Produces in `AudioButton`: optionales Prop `autoplayDelayMs?: number` (Standard 0).
- Produces: `Answer = { verdict; ms; usedHint; selfRated?: true }`.
- Consumes: `app.settings.successSound` (Settings aus `useAppState`).

- [ ] **Step 1: Tests schreiben.**
  - `tests/media/chime.test.ts`: `'ohne AudioContext still und ohne Fehler'` (jsdom: `expect(() => playChime()).not.toThrow()`); `'mit Fake-AudioContext: zwei Oszillatoren, aufsteigend, Pegel höchstens 0,2, Ende höchstens 0,25 s'`; `'suspendierter Kontext wird fortgesetzt'` (Fake mit `state: 'suspended'`, `resume` aufgerufen); `'Kontext wird wiederverwendet'` (zweimal spielen, Konstruktor einmal).
  - `tests/ui/chime.test.tsx` mit `setChimePlayer(spy)` und Runde aus `tests/ui/fixtures.ts`: Ton einmal bei richtig getipptem Abruf; nicht bei falscher Antwort; nicht bei der Ratefrage; nicht bei `settings.successSound === false`; einmal bei `accent`; nicht bei "Klang gleich" in `Speak`; nicht im Einstufungstest; zweite Ziffer auf beantworteter Auswahl löst keinen zweiten Ton aus. TypeBox: bei richtiger Antwort und eingeschaltetem Ton startet `play` der Ansage erst nach `CHIME_MS + 50` (Fake-Timer), bei abgeschaltetem Ton oder falscher Antwort sofort.
- [ ] **Step 2:** Tests laufen rot.
- [ ] **Step 3:** `chime.ts` umsetzen (Kontext lazy beim ersten Aufruf, der immer aus einer Nutzergeste kommt; `resume()` wenn `suspended`; alles in try/catch). In `Round.answered`: wenn Form nicht `intro`/`dialog`, kein `selfRated`, Verdikt nicht `wrong` und `app.settings.successSound !== false`, dann `playChime()`. Für die TypeBox-Verzögerung reicht TypeBox die Information "Ton spielt" nicht selbst aus: Round stellt sie über `RoundEnv` bereit (neues Feld `chimeOn: boolean` in `src/ui/tasks/env.ts`), TypeBox setzt `autoplayDelayMs` nur bei richtiger Antwort und `chimeOn`.
- [ ] **Step 4:** `npx vitest run` grün, `npx tsc --noEmit` ohne Fehler. Im Browser hören: leise, kurz, nicht verspielt, überlagert die Ansage nicht.
- [ ] **Step 5:** Commit `feat: leiser Ton bei richtiger Antwort`.

### Task 4: Schalter in den Einstellungen

**Files:**
- Modify: `src/ui/Settings.tsx` (und ggf. `src/ui/theme.css`)
- Test: `tests/ui/Settings.test.tsx`

**Interfaces:**
- Consumes: `app.updateSettings({ successSound: boolean })`, `settings.successSound` aus Task 3.

- [ ] **Step 1: Tests schreiben:** `'Ton bei richtiger Antwort: standardmäßig an'` (Schalter mit Namen "Ton bei richtiger Antwort" ist `checked`, wenn das Feld fehlt); `'Abschalten speichert successSound false'` (Spy auf `updateSettings` mit `{ successSound: false }`); `'Einschalten speichert true'`.
- [ ] **Step 2:** rot.
- [ ] **Step 3:** Schalter als zugängliches Kontrollkästchen bzw. Switch im Stil der übrigen Einstellungen einbauen, mit `design-taste-frontend` prüfen.
- [ ] **Step 4:** `npx vitest run` grün, `npm run build` ohne Fehler.
- [ ] **Step 5:** Commit `feat: Ton bei richtiger Antwort abschaltbar`.
