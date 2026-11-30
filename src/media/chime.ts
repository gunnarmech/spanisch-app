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
  return ctx;
}

function synth(): void {
  const c = context();
  if (!c) return;
  if (c.state === 'suspended') void c.resume().catch(() => {});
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

/** Ersetzt die Tonerzeugung (Tests); null stellt die echte wieder her. */
export function setChimePlayer(fn: (() => void) | null): void {
  player = fn;
}
