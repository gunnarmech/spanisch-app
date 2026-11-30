import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';

const audio = vi.hoisted(() => ({ play: vi.fn(async () => 'ok') }));
vi.mock('../../src/media/audio', () => audio);

import { AudioButton } from '../../src/ui/tasks/AudioButton';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe('AudioButton mit Verzögerung', () => {
  it('spielt nach der Verzögerung einmal', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    render(<AudioButton url="u.mp3" autoplay autoplayDelayMs={300} />);
    await vi.advanceTimersByTimeAsync(299);
    expect(audio.play).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2);
    expect(audio.play).toHaveBeenCalledTimes(1);
  });

  it('Klick während der Verzögerung: kein zweiter Start danach', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    render(<AudioButton url="u.mp3" autoplay autoplayDelayMs={300} />);
    await vi.advanceTimersByTimeAsync(100);
    fireEvent.click(screen.getByRole('button', { name: 'Anhören' }));
    expect(audio.play).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(500);
    expect(audio.play).toHaveBeenCalledTimes(1);
  });

  it('Leertaste während der Verzögerung: kein zweiter Start danach', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    render(<AudioButton url="u.mp3" spaceKey autoplay autoplayDelayMs={300} />);
    await vi.advanceTimersByTimeAsync(100);
    fireEvent.keyDown(window, { key: ' ' });
    expect(audio.play).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(500);
    expect(audio.play).toHaveBeenCalledTimes(1);
  });
});
