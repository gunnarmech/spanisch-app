/** Kurzer, leiser Bestätigungston bei richtiger Antwort: per Web Audio erzeugt, keine Datei. */

/** Dauer in Millisekunden; nach dieser Zeit darf eine Ansage beginnen. */
export const CHIME_MS = 250;

// Zwei Sinustöne aufwärts, eine große Terz (E5 nach G#5), weich ein- und ausgeblendet.
const NOTES = [
  { freq: 660, at: 0, len: 0.13 },
  { freq: 830, at: 0.11, len: 0.13 },
];
const PEAK = 0.16;

type Ctx = AudioContext;
let ctx: Ctx | null = null;
let player: (() => void) | null = null;

function context(): Ctx | null {
  if (ctx) return ctx;
  const g = globalThis as { AudioContext?: new () => Ctx; webkitAudioContext?: new () => Ctx };
  const Ctor = g.AudioContext ?? g.webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  // iPhone: Web Audio folgt sonst dem Stummschalter, die Ansagen (Audio-Element) nicht.
  try {
    const session = (globalThis.navigator as { audioSession?: { type: string } } | undefined)?.audioSession;
    if (session) session.type = 'playback';
  } catch {
    // Nur eine Zugabe.
  }
  return ctx;
}

/** WebKit meldet nach App-Wechsel oder Anruf 'interrupted', nicht nur 'suspended'. */
function wake(c: Ctx): void {
  if (c.state !== 'running') void Promise.resolve(c.resume()).catch(() => {});
}

function synth(): void {
  const c = context();
  if (!c) return;
  wake(c);
  const t0 = c.currentTime;
  for (const n of NOTES) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = n.freq;
    const start = t0 + n.at;
    const end = start + n.len;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(PEAK, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(start);
    osc.stop(end);
  }
}

/** Spielt den Ton. Wirft nie; ohne Web Audio bleibt es still. */
export function playChime(): void {
  try {
    (player ?? synth)();
  } catch {
    // Der Ton ist nur eine Zugabe.
  }
}

/**
 * Legt den Kontext an und setzt ihn fort, ohne Ton. Aus einer Nutzergeste heraus aufrufen, wenn der Ton
 * erst später (nach einem await) kommt: iOS startet einen außerhalb der Geste angelegten Kontext gesperrt.
 * Wirft nie; mit Ersatz-Player (Tests) untätig.
 */
export function primeChime(): void {
  if (player) return;
  try {
    const c = context();
    if (c) wake(c);
  } catch {
    // Der Ton ist nur eine Zugabe.
  }
}

/** Ersetzt die Tonerzeugung (Tests); null stellt die echte wieder her. */
export function setChimePlayer(fn: (() => void) | null): void {
  player = fn;
}
