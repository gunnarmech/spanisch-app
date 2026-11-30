import { useState } from 'preact/hooks';
import { AudioButton } from './AudioButton';
import { choiceOptions } from './distractors';
import { useRoundEnv } from './env';
import { isTyping, useKey } from './keys';
import type { TaskProps } from './types';

/**
 * Erstkontakt. Wort, Wendung, Satz: erst raten (vier Bedeutungen), dann auflösen mit Bedeutung, Notiz, Beispielen.
 * Hörpaare zeigen die Liste. Nie eine Bewertung: es gibt kein onAnswered, nur onDone.
 */
export function Intro({ task, item, onDone }: TaskProps) {
  const env = useRoundEnv();
  const [options] = useState(() =>
    item.kind === 'word' || item.kind === 'phrase' || item.kind === 'sentence'
      ? choiceOptions(item, env.situations, task.situationId)
      : [],
  );
  const [picked, setPicked] = useState<string | null>(null);
  const pick = (o: string) => {
    if (picked !== null) return;
    (document.activeElement as HTMLElement | null)?.blur();
    setPicked(o);
  };
  useKey((e) => {
    if (isTyping(e) || e.repeat) return;
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1 && n <= options.length) pick(options[n - 1]);
  });
  const go = (
    <button
      type="button"
      class="btn btn--primary"
      data-primary
      onClick={() => onDone({ verdict: 'correct', ms: 0, usedHint: false })}
    >
      Weiter
    </button>
  );

  if (item.kind === 'pair') {
    return (
      <div class="task">
        <p class="ask">Diese Wörter klingen ähnlich. Hör genau hin.</p>
        <ul class="plain">
          {item.options.map((o, i) => (
            <li key={o} class="lineup">
              <span class="spanish">{o}</span>
              <AudioButton url={env.urlFor(task, `${item.id}-opt${i + 1}`)} spaceKey={i === 0} />
            </li>
          ))}
        </ul>
        {go}
      </div>
    );
  }
  if (item.kind !== 'word' && item.kind !== 'phrase' && item.kind !== 'sentence') return null;

  const examples = item.kind === 'sentence' ? [] : item.examples;
  const resolved = picked !== null;
  return (
    <div class="task">
      <p class="ask">{resolved ? 'Neu' : 'Neu. Was könnte das heißen?'}</p>
      <p class="spanish big">{item.es}</p>
      <AudioButton url={env.urlFor(task, item.id)} spaceKey autoplay />
      <ol class="options">
        {options.map((o, i) => {
          const state = !resolved ? '' : o === item.de ? 'right' : o === picked ? 'picked' : 'rest';
          return (
            <li key={o}>
              <button type="button" class={`option surface ${state}`} aria-disabled={resolved} onClick={() => pick(o)}>
                <span class="key num">{i + 1}</span>
                <span>{o}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {resolved && (
        <div class="feedback" role="status">
          <p class="verdict">{picked === item.de ? 'Gut geraten.' : 'Das heißt:'}</p>
          <p class="german">{item.de}</p>
          {item.kind !== 'sentence' && item.note && <p class="note">{item.note}</p>}
          {item.kind !== 'sentence' && item.chile && <p class="note">In Chile: {item.chile.note}</p>}
          {examples.length > 0 && (
            <ul class="plain examples">
              {examples.map((ex, i) => (
                <li key={ex.es}>
                  <span class="spanish">{ex.es}</span>
                  <span class="german">{ex.de}</span>
                  <AudioButton url={env.urlFor(task, `${item.id}-ex${i + 1}`)} />
                </li>
              ))}
            </ul>
          )}
          {go}
        </div>
      )}
    </div>
  );
}
