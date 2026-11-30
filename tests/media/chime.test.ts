import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Osc = { type: string; frequency: { value: number }; connect: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> };
type Gain = { gain: { values: number[]; setValueAtTime(v: number, t: number): void; linearRampToValueAtTime(v: number, t: number): void; exponentialRampToValueAtTime(v: number, t: number): void }; connect: ReturnType<typeof vi.fn> };

function installFake(state: 'running' | 'suspended' = 'running') {
  const oscs: Osc[] = [];
  const gains: Gain[] = [];
  const resume = vi.fn(async () => {});
  const ctor = vi.fn(function (this: Record<string, unknown>) {
    this.state = state;
    this.currentTime = 0;
    this.destination = {};
    this.resume = resume;
    this.createOscillator = () => {
      const o: Osc = { type: '', frequency: { value: 0 }, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
      oscs.push(o);
      return o;
    };
    this.createGain = () => {
      const values: number[] = [];
      const g: Gain = {
        gain: {
          values,
          setValueAtTime: (v) => void values.push(v),
          linearRampToValueAtTime: (v) => void values.push(v),
          exponentialRampToValueAtTime: (v) => void values.push(v),
        },
        connect: vi.fn(),
      };
      gains.push(g);
      return g;
    };
  });
  (globalThis as { AudioContext?: unknown }).AudioContext = ctor;
  return { oscs, gains, resume, ctor };
}

async function load() {
  vi.resetModules();
  return import('../../src/media/chime');
}

beforeEach(() => {
  delete (globalThis as { AudioContext?: unknown }).AudioContext;
  delete (globalThis as { webkitAudioContext?: unknown }).webkitAudioContext;
});
afterEach(() => {
  delete (globalThis as { AudioContext?: unknown }).AudioContext;
});

describe('playChime', () => {
  it('ohne AudioContext still und ohne Fehler', async () => {
    const { playChime } = await load();
    expect(() => playChime()).not.toThrow();
  });

  it('mit Fake-AudioContext: zwei Oszillatoren, aufsteigend, Pegel höchstens 0,2, Ende höchstens 0,25 s', async () => {
    const fake = installFake();
    const { playChime, CHIME_MS } = await load();
    playChime();
    expect(fake.oscs).toHaveLength(2);
    const [a, b] = fake.oscs.map((o) => o.frequency.value);
    expect(a).toBeGreaterThanOrEqual(660);
    expect(b).toBeLessThanOrEqual(990);
    expect(b).toBeGreaterThan(a);
    const peak = Math.max(...fake.gains.flatMap((g) => g.gain.values));
    expect(peak).toBeLessThanOrEqual(0.2);
    expect(peak).toBeGreaterThanOrEqual(0.15);
    const ends = fake.oscs.map((o) => o.stop.mock.calls[0][0] as number);
    expect(Math.max(...ends)).toBeLessThanOrEqual(0.25);
    expect(CHIME_MS).toBe(250);
    for (const o of fake.oscs) expect(o.start).toHaveBeenCalled();
  });

  it('suspendierter Kontext wird fortgesetzt', async () => {
    const fake = installFake('suspended');
    const { playChime } = await load();
    playChime();
    expect(fake.resume).toHaveBeenCalled();
  });

  it('Kontext wird wiederverwendet', async () => {
    const fake = installFake();
    const { playChime } = await load();
    playChime();
    playChime();
    expect(fake.ctor).toHaveBeenCalledTimes(1);
  });

  it('wirft nie, auch wenn der Kontext fehlschlägt', async () => {
    (globalThis as { AudioContext?: unknown }).AudioContext = function () {
      throw new Error('kaputt');
    };
    const { playChime } = await load();
    expect(() => playChime()).not.toThrow();
  });
});
