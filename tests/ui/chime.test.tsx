import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const speech = vi.hoisted(() => ({
  speechSupported: vi.fn(() => false),
  recognize: vi.fn(async (): Promise<string | null> => null),
  recordClip: vi.fn(async (): Promise<Blob | null> => null),
  recordingSupported: vi.fn(() => false),
}));
vi.mock('../../src/media/speech', () => speech);

const audio = vi.hoisted(() => ({
  play: vi.fn(async () => {}),
  stop: vi.fn(() => {}),
  loadManifest: vi.fn(async (_id: string): Promise<import('../../src/media/audio').Manifest> => ({})),
}));
vi.mock('../../src/media/audio', async (orig) => ({
  ...(await orig<typeof import('../../src/media/audio')>()),
  play: audio.play,
  stopAudio: audio.stop,
  loadManifest: audio.loadManifest,
}));

import type { Manifest } from '../../src/media/audio';
import type { ChileClip, Situation } from '../../src/content/types';
import type { Task } from '../../src/engine/round';
import { replay, type Stage } from '../../src/engine/state';
import { CHIME_MS, setChimePlayer } from '../../src/media/chime';
import { Placement } from '../../src/ui/Placement';
import { Round } from '../../src/ui/Round';
import { RoundEnvContext } from '../../src/ui/tasks/env';
import { TypeBox } from '../../src/ui/tasks/TypeBox';
import { validCardIds } from '../../src/ui/useAppState';
import { fakeApp, situation } from './fixtures';

const noop = () => {};
const spy = vi.fn();

beforeEach(() => {
  setChimePlayer(spy);
});
afterEach(() => {
  cleanup();
  setChimePlayer(null);
  vi.clearAllMocks();
  audio.loadManifest.mockImplementation(async () => ({}));
  vi.useRealTimers();
});

function guess() {
  fireEvent.click(document.querySelector('.option') as HTMLElement);
}

/** Beide Einführungen durchklicken, danach steht der erste Abruf von "hola" an. */
async function toFirstCheck() {
  await screen.findByText('hola');
  guess();
  fireEvent.click(await screen.findByRole('button', { name: 'Weiter' }));
  expect(await screen.findByText('adiós')).toBeTruthy();
  guess();
  fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
  await screen.findByText('Wie sagt man das auf Spanisch?');
}

function typeAnswer(text: string) {
  const box = screen.getByLabelText('Deine Antwort auf Spanisch') as HTMLInputElement;
  fireEvent.input(box, { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Prüfen' }));
}

describe('Bestätigungston in der Runde', () => {
  it('einmal bei richtig getipptem Abruf, nicht bei der Ratefrage', async () => {
    render(<Round app={fakeApp()} onExit={noop} onAgain={noop} />);
    await toFirstCheck();
    expect(spy).not.toHaveBeenCalled();
    typeAnswer('hola');
    expect(await screen.findByText('Richtig.')).toBeTruthy();
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
  });

  it('nicht bei falscher Antwort', async () => {
    const app = fakeApp();
    render(<Round app={app} onExit={noop} onAgain={noop} />);
    await toFirstCheck();
    typeAnswer('xyz');
    await screen.findByText(/Hinweis/);
    typeAnswer('xyz');
    await screen.findByText('Nicht ganz. Richtig ist:');
    await waitFor(() => expect(app.record).toHaveBeenCalled());
    expect(spy).not.toHaveBeenCalled();
  });

  it('nicht bei settings.successSound === false', async () => {
    const app = fakeApp({ settings: { device: 'test', retention: 0.9, voiceSpeedNew: 'slow', successSound: false } });
    render(<Round app={app} onExit={noop} onAgain={noop} />);
    await toFirstCheck();
    typeAnswer('hola');
    await screen.findByText('Richtig.');
    await waitFor(() => expect(app.record).toHaveBeenCalled());
    expect(spy).not.toHaveBeenCalled();
  });

  it('einmal bei accent', async () => {
    const adios = { ...situation, items: [situation.items[1]] };
    const app = fakeApp({ situations: [adios] });
    render(<Round app={app} onExit={noop} onAgain={noop} />);
    await screen.findByText('adiós');
    guess();
    fireEvent.click(await screen.findByRole('button', { name: 'Weiter' }));
    await screen.findByText('Wie sagt man das auf Spanisch?');
    typeAnswer('adios');
    expect(await screen.findByText(/Akzente/)).toBeTruthy();
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
  });

  it('zweite Ziffer auf beantworteter Auswahl löst keinen zweiten Ton aus', async () => {
    const words = ['hola', 'mesa', 'sol', 'luz'].map((es, i) => ({
      id: `w-${es}`,
      kind: 'word' as const,
      es,
      de: ['hallo', 'Tisch', 'Sonne', 'Licht'][i],
      forms: [es],
      examples: [],
    }));
    const states = replay(
      [{ id: 'e1', cardId: 'w-hola', ts: Date.now() - 30 * 86_400_000, device: 'x', kind: 'review', rating: 3, stage: 0 }],
      new Set(words.map((w) => w.id)),
    );
    for (const w of words.slice(1)) {
      states.set(w.id, { ...states.get('w-hola')!, card: { ...states.get('w-hola')!.card, due: new Date(Date.now() + 86_400_000) } });
    }
    const app = fakeApp({ states, situations: [{ ...situation, items: words }] });
    render(<Round app={app} onExit={noop} onAgain={noop} />);
    await screen.findByText('Was bedeutet das?');
    const options = screen.getAllByRole('button', { name: /^\d/ });
    const index = options.findIndex((b) => b.textContent?.includes('hallo'));
    await waitFor(() => {
      fireEvent.keyDown(window, { key: String(index + 1) });
      expect(screen.getByText('Richtig.')).toBeTruthy();
    });
    fireEvent.keyDown(window, { key: String(index + 1) });
    fireEvent.keyDown(window, { key: String(index + 1) });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('nicht bei "Klang gleich" in Speak', async () => {
    const only: Situation = { ...situation, items: [situation.items[0]] };
    const base = replay(
      [0, 1, 2].map((stage) => ({
        id: `e${stage}`,
        cardId: 'w-hola',
        ts: Date.now() - (40 - stage) * 86_400_000,
        device: 'x',
        kind: 'review' as const,
        rating: 3 as const,
        stage: stage as Stage,
      })),
      new Set(['w-hola']),
    );
    expect(base.get('w-hola')!.stage).toBe(3);
    speech.recordingSupported.mockReturnValue(true);
    speech.recordClip.mockResolvedValue(new Blob(['x']));
    URL.createObjectURL = vi.fn(() => 'blob:clip');
    URL.revokeObjectURL = vi.fn();
    const app = fakeApp({ states: base, situations: [only] });
    render(<Round app={app} onExit={noop} onAgain={noop} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Sprechen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Klang gleich' }));
    await waitFor(() => expect(app.record).toHaveBeenCalledTimes(1));
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('laufende Ansage beim richtigen Antworten', () => {
  it('wird vor dem Ton angehalten', async () => {
    render(<Round app={fakeApp()} onExit={noop} onAgain={noop} />);
    await toFirstCheck();
    audio.stop.mockClear();
    typeAnswer('hola');
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    expect(audio.stop).toHaveBeenCalledTimes(1);
    expect(audio.stop.mock.invocationCallOrder[0]).toBeLessThan(spy.mock.invocationCallOrder[0]);
  });

  it('läuft bei falscher Antwort weiter', async () => {
    const app = fakeApp();
    render(<Round app={app} onExit={noop} onAgain={noop} />);
    await toFirstCheck();
    audio.stop.mockClear();
    typeAnswer('xyz');
    await screen.findByText(/Hinweis/);
    typeAnswer('xyz');
    await screen.findByText('Nicht ganz. Richtig ist:');
    await waitFor(() => expect(app.record).toHaveBeenCalled());
    expect(audio.stop).not.toHaveBeenCalled();
  });

  it('läuft ohne Ton (abgeschaltet) weiter', async () => {
    const app = fakeApp({ settings: { device: 'test', retention: 0.9, voiceSpeedNew: 'slow', successSound: false } });
    render(<Round app={app} onExit={noop} onAgain={noop} />);
    await toFirstCheck();
    audio.stop.mockClear();
    typeAnswer('hola');
    await screen.findByText('Richtig.');
    await waitFor(() => expect(app.record).toHaveBeenCalled());
    expect(audio.stop).not.toHaveBeenCalled();
  });
});

describe('Chile-Aufnahme', () => {
  const chileSituation: Situation = {
    id: '01-grundlagen',
    order: 1,
    title: 'Grundlagen',
    items: [
      { id: 'w-hola', kind: 'word', es: 'hola', de: 'hallo', forms: ['hola'], examples: [] },
      { id: 'w-mesa', kind: 'word', es: 'mesa', de: 'Tisch', forms: ['mesa'], examples: [] },
      { id: 'd-1', kind: 'dialog', title: 'Gruß', lines: [{ speaker: 'A', es: 'hola', de: 'Hallo' }] },
    ],
  };
  const clips: ChileClip[] = [
    { id: 'c-hola', es: 'hola', de: 'hallo da', gender: 'f', source: 's' },
    { id: 'c-mesa', es: 'mesa', de: 'Tisch da', gender: 'f', source: 's' },
  ];
  const toClip = async () => {
    audio.loadManifest.mockImplementation(async (id: string): Promise<Manifest> =>
      id === 'chile-echt'
        ? { 'c-hola': [{ voice: 'cl-f', speed: 'normal' }], 'c-mesa': [{ voice: 'cl-f', speed: 'normal' }] }
        : {},
    );
    const states = replay([{ id: 'k1', cardId: 'w-hola', ts: Date.now(), device: 'd', kind: 'known' }], validCardIds([chileSituation]));
    const app = fakeApp({ situations: [chileSituation], states, clips, heard: new Map([['d-1', 1]]) });
    render(<Round app={app} onExit={noop} onAgain={noop} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Kann ich schon' }));
    await screen.findByText('Chile hören');
    return app;
  };
  // Nur "hola" ist bekannt, also wird c-hola gewählt; "Tisch da" ist der Ablenker.
  it('richtig geraten: ein Ton, heard wird geschrieben', async () => {
    const app = await toClip();
    fireEvent.click(screen.getByRole('button', { name: /hallo da/ }));
    await waitFor(() => expect(app.record).toHaveBeenCalledWith({ kind: 'heard', cardId: 'c-hola' }));
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('falsch geraten: kein Ton, heard wird trotzdem geschrieben', async () => {
    const app = await toClip();
    fireEvent.click(screen.getByRole('button', { name: /Tisch da/ }));
    await waitFor(() => expect(app.record).toHaveBeenCalledWith({ kind: 'heard', cardId: 'c-hola' }));
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('Einstufungstest', () => {
  it('spielt keinen Ton', () => {
    const app = fakeApp();
    render(<Placement app={app} onFinish={noop} />);
    fireEvent.click(screen.getByRole('button', { name: /hallo/ }));
    expect(app.record).toHaveBeenCalledWith({ kind: 'known', cardId: 'w-hola' });
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('TypeBox und Ansage', () => {
  const task: Task = { cardId: 'w-hola', itemId: 'w-hola', situationId: 's1', form: 'type', isNew: false };
  const env = (chimeOn: boolean) => ({ situations: [], urlFor: () => 'u.mp3', chimeOn });
  const submit = (text: string) => {
    fireEvent.input(screen.getByLabelText('Deine Antwort auf Spanisch'), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Prüfen' }));
  };
  const show = (chimeOn: boolean) =>
    render(
      <RoundEnvContext.Provider value={env(chimeOn)}>
        <TypeBox task={task} prompt="hallo" targets={['hola']} audioKey="w-hola" onDone={noop} />
      </RoundEnvContext.Provider>,
    );

  it('richtig mit Ton: die Ansage startet erst nach CHIME_MS + 50', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    show(true);
    submit('hola');
    await vi.advanceTimersByTimeAsync(100);
    expect(audio.play).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(100 + CHIME_MS + 50);
    expect(audio.play).toHaveBeenCalledWith('u.mp3');
  });

  it('richtig ohne Ton: sofort', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    show(false);
    submit('hola');
    await vi.advanceTimersByTimeAsync(100);
    expect(audio.play).toHaveBeenCalledWith('u.mp3');
  });

  it('falsch mit Ton: sofort', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    show(true);
    submit('xyz');
    submit('xyz');
    await vi.advanceTimersByTimeAsync(100);
    expect(audio.play).toHaveBeenCalledWith('u.mp3');
  });
});
