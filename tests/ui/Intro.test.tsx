import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Item } from '../../src/content/types';
import type { Task } from '../../src/engine/round';
import { Intro } from '../../src/ui/tasks/Intro';
import { RoundEnvContext } from '../../src/ui/tasks/env';
import { situation } from './fixtures';

afterEach(cleanup);

const more: Item[] = ['mesa', 'sol', 'luz'].map((es, i) => ({
  id: `w-${es}`,
  kind: 'word' as const,
  es,
  de: ['Tisch', 'Sonne', 'Licht'][i],
  forms: [es],
  examples: [],
}));
const situations = [{ ...situation, items: [...situation.items, ...more] }];
const task: Task = { cardId: 'w-hola', itemId: 'w-hola', situationId: 's1', form: 'intro', isNew: true };
const hola = { ...situation.items[0], note: 'Gruß für alle Tageszeiten' } as Item;

function setup(item: Item = hola) {
  const onDone = vi.fn();
  const onAnswered = vi.fn();
  render(
    <RoundEnvContext.Provider value={{ situations, urlFor: () => null }}>
      <Intro task={task} item={item} onAnswered={onAnswered} onDone={onDone} />
    </RoundEnvContext.Provider>,
  );
  return { onDone, onAnswered };
}
const optionButtons = () => screen.getAllByRole('button').filter((b) => b.classList.contains('option'));

const wrongOption = () => optionButtons().find((b) => !b.textContent?.includes('hallo'))!;

describe('Intro als Ratefrage', () => {
  it('zeigt erst die Ratefrage ohne Bedeutung', () => {
    setup();
    expect(screen.getByText('Neu. Was könnte das heißen?')).toBeTruthy();
    expect(screen.getByText('hola')).toBeTruthy();
    expect(optionButtons()).toHaveLength(4);
    expect(screen.getByRole('button', { name: /hallo/ })).toBeTruthy();
    expect(document.querySelector('.german')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Weiter' })).toBeNull();
  });

  it('falsche Wahl: neutral aufgelöst', () => {
    setup();
    fireEvent.click(wrongOption());
    expect(screen.getByText('Das heißt:')).toBeTruthy();
    expect(screen.queryByText('Nicht ganz.')).toBeNull();
    expect(document.querySelector('.option.wrong')).toBeNull();
    expect(document.querySelector('.german')?.textContent).toBe('hallo');
    expect(screen.getByText('Gruß für alle Tageszeiten')).toBeTruthy();
    expect(screen.getByText('Hola.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Weiter' })).toBeTruthy();
  });

  it('richtige Wahl: Gut geraten.', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: /hallo/ }));
    expect(screen.getByText('Gut geraten.')).toBeTruthy();
    expect(screen.queryByText('Das heißt:')).toBeNull();
    expect(document.querySelector('.german')?.textContent).toBe('hallo');
    expect(screen.getByText('Hola.')).toBeTruthy();
  });

  it('keine Bewertung', () => {
    const { onDone, onAnswered } = setup();
    fireEvent.click(wrongOption());
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(onAnswered).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith({ verdict: 'correct', ms: 0, usedHint: false });
  });

  it('Doppelwahl zählt einmal', () => {
    setup();
    const [a, b] = optionButtons();
    const first = a.textContent;
    fireEvent.click(a);
    const state = optionButtons().map((o) => o.className);
    fireEvent.click(b);
    fireEvent.keyDown(window, { key: '3' });
    expect(optionButtons().map((o) => o.className)).toEqual(state);
    expect(first).toBeTruthy();
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });

  it('Ziffertaste wählt', () => {
    setup();
    fireEvent.keyDown(window, { key: '1' });
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('Hörpaar unverändert', () => {
    const pair = { id: 'p-1', kind: 'pair', es: 'pero', de: '', options: ['pero', 'perro'] } as unknown as Item;
    setup(pair);
    expect(screen.getByText('perro')).toBeTruthy();
    expect(optionButtons()).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Weiter' })).toBeTruthy();
  });
});
