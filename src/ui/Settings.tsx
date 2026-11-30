import { useEffect, useRef, useState } from 'preact/hooks';
import { RESET_CARD } from '../engine/state';
import { exportBackup, importBackup } from '../store/backup';
import { saveBackupFile } from '../store/exportFile';
import { placementItems } from './Placement';
import type { AppState } from './useAppState';

const TOKEN_URL = 'https://github.com/settings/tokens/new?scopes=gist&description=spanisch-app';

type Props = { app: AppState; onBack(): void; onDiagnose(): void; onSources?(): void; onPlacement?(): void };

function when(ts: number | undefined): string {
  return ts ? new Date(ts).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : 'noch nie';
}

export function Settings({ app, onBack, onDiagnose, onSources, onPlacement }: Props) {
  const { settings } = app;
  const [token, setToken] = useState(settings.gistToken ?? '');
  const [retention, setRetention] = useState(settings.retention);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const resetting = useRef(false);
  const [resetError, setResetError] = useState('');
  const cancelRef = useRef<HTMLButtonElement>(null);
  const resetButtonRef = useRef<HTMLButtonElement>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
    else if (cancelled.current) {
      cancelled.current = false;
      resetButtonRef.current?.focus();
    }
  }, [confirming]);

  const resetAll = async () => {
    if (resetting.current) return;
    resetting.current = true;
    setResetError('');
    try {
      await app.record({ kind: 'reset', cardId: RESET_CARD });
    } catch {
      resetting.current = false;
      setResetError('Zurücksetzen hat nicht geklappt. Bitte noch einmal versuchen.');
      return;
    }
    void app.sync();
    onBack();
  };

  /** Ein anderer Token gehört womöglich zu einem anderen Konto, daher wird das gemerkte Gist verworfen. */
  const commitToken = async () => {
    const value = token.trim();
    if (value !== (settings.gistToken ?? '')) await app.updateSettings({ gistToken: value || undefined, gistId: undefined });
  };

  const syncClick = async () => {
    setBusy(true);
    await commitToken();
    const res = await app.sync();
    setNote(
      'error' in res
        ? ''
        : !token.trim()
          ? 'Ohne Token wird nichts abgeglichen.'
          : res.added + res.pushed === 0
            ? 'Alles ist auf dem gleichen Stand.'
            : `Abgeglichen: ${res.added} geholt, ${res.pushed} gesendet.`,
    );
    setBusy(false);
  };

  const download = async () => {
    const blob = await exportBackup(app.db);
    await saveBackupFile(blob, `spanisch-app-sicherung-${new Date().toISOString().slice(0, 10)}.json`);
  };

  const upload = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const count = await importBackup(app.db, file);
      await app.reload();
      setNote(count === 0 ? 'Die Sicherung enthielt nichts Neues.' : `${count} neue Ereignisse eingelesen.`);
    } catch (err) {
      setNote((err as Error).message);
    }
    input.value = '';
  };

  return (
    <>
      <button type="button" class="link back" onClick={onBack}>
        Zurück
      </button>
      <header class="masthead">
        <h1>Einstellungen</h1>
      </header>

      <section class="block">
        <h2>Abgleich zwischen Geräten</h2>
        <p class="german">
          Mit einem GitHub-Token mit nur dem Recht "gist" legt die App ein privates Gist an und gleicht deinen Lernstand darüber ab.{' '}
          <a href={TOKEN_URL} target="_blank" rel="noopener noreferrer">
            Token anlegen
          </a>
        </p>
        <label class="label" for="gist-token">GitHub-Token</label>
        <input
          class="field"
          id="gist-token"
          type="password"
          autocomplete="off"
          spellcheck={false}
          value={token}
          onInput={(e) => setToken((e.currentTarget as HTMLInputElement).value)}
          onBlur={() => void commitToken()}
        />
        <p class="german">Letzter Abgleich: {when(settings.lastSync)}</p>
        <button type="button" class="btn btn--secondary" disabled={busy} onClick={() => void syncClick()}>
          Jetzt abgleichen
        </button>
        {app.syncError && <p class="quiet">{app.syncError}</p>}
        {note && <p class="quiet" role="status">{note}</p>}
      </section>

      <section class="block">
        <h2>Sicherung</h2>
        <div class="actions">
          <button type="button" class="btn btn--secondary" onClick={() => void download()}>
            Export
          </button>
          <label class="btn btn--secondary filebutton">
            Import
            <input type="file" accept="application/json,.json" onChange={(e) => void upload(e)} />
          </label>
        </div>
      </section>

      <section class="block">
        <h2>Lernen</h2>
        <label class="label" for="retention">
          Ziel-Behaltensquote: <span class="num">{Math.round(retention * 100)}</span> %
        </label>
        <input
          id="retention"
          type="range"
          min="0.8"
          max="0.95"
          step="0.01"
          value={retention}
          onInput={(e) => setRetention(Number((e.currentTarget as HTMLInputElement).value))}
          onChange={() => void app.updateSettings({ retention })}
        />
        <p class="german">Höher heißt öfter wiederholen, niedriger heißt weniger Aufwand.</p>
        <label class="check" for="success-sound">
          <input
            id="success-sound"
            type="checkbox"
            checked={settings.successSound !== false}
            onChange={(e) => void app.updateSettings({ successSound: (e.currentTarget as HTMLInputElement).checked })}
          />
          Ton bei richtiger Antwort
        </label>
        {placementItems(app.situations, app.states, 1).length > 0 ? (
          <button type="button" class="btn btn--secondary" onClick={() => onPlacement?.()}>
            Einstufung machen
          </button>
        ) : (
          <p class="quiet">Es gibt gerade nichts einzustufen.</p>
        )}
      </section>

      <section class="block">
        <h2>Neu anfangen</h2>
        <p class="german">
          Dein Lernstand beginnt auf allen Geräten, die abgleichen, wieder von vorn. Einstellungen und Token bleiben.
        </p>
        {confirming ? (
          <div class="confirm" role="group" aria-label="Zurücksetzen bestätigen">
            <p>Wirklich alles zurücksetzen? Das lässt sich nicht rückgängig machen.</p>
            {resetError && <p class="quiet" role="alert">{resetError}</p>}
            <div class="actions">
              <button type="button" class="btn btn--secondary" onClick={() => void resetAll()}>
                Ja, alles zurücksetzen
              </button>
              <button type="button" class="btn btn--secondary" ref={cancelRef}
                onClick={() => {
                  cancelled.current = true;
                  setResetError('');
                  setConfirming(false);
                }}>
                Abbrechen
              </button>
            </div>
          </div>
        ) : (
          <button type="button" class="btn btn--secondary" ref={resetButtonRef} onClick={() => setConfirming(true)}>
            Fortschritt zurücksetzen
          </button>
        )}
      </section>

      <footer class="foot">
        <button type="button" class="link" onClick={onDiagnose}>
          Diagnose
        </button>
        {onSources && (
          <button type="button" class="link" onClick={onSources}>
            Quellen
          </button>
        )}
      </footer>
    </>
  );
}
