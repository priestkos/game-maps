import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import manifestJson from '../data/manifest.json';
import type { Manifest } from '../types';
import { useProgress } from '../context/ProgressContext';
import { exportPayload, parseImport, totalMarks } from '../lib/progress';
import { formatNumber } from '../lib/map';
import { CloseIcon, DownloadIcon, UploadIcon } from './icons';

const manifest = manifestJson as Manifest;

interface Props {
  open: boolean;
  onClose: () => void;
}

type Message = { kind: 'ok' | 'error'; text: string } | null;

export function ProgressDialog({ open, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { state, warning, counts, importProgress, resetAll } = useProgress();
  const [message, setMessage] = useState<Message>(null);
  const [confirmReset, setConfirmReset] = useState<typeof resetAll | null>(null);
  const titleId = useId();
  const inputId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (open) {
      setConfirmReset(null);
      setMessage(null);
    }
  }, [open]);

  const handleExport = () => {
    const payload = exportPayload(state);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `game-maps-progress-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    const marks = totalMarks(state);
    setMessage({ kind: 'ok', text: `Exported ${formatNumber(marks)} marked ${marks === 1 ? 'record' : 'records'} as JSON.` });
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseImport(text);
      if (result.ok) {
        if (!dialogRef.current?.open) return;
        const preview = `Replace all three games? ${totalMarks(state)} marked records now, ${result.marks} after import. Missing lists will be cleared. This cannot be undone.`;
        if (!window.confirm(preview)) return;
        if (await importProgress(result.progress) !== 'saved') {
          setMessage({ kind: 'error', text: 'Import not applied.' });
          return;
        }
        setConfirmReset(null);
        setMessage({
          kind: 'ok',
          text: `Imported ${formatNumber(result.marks)} marked ${result.marks === 1 ? 'record' : 'records'} from ${file.name}.`,
        });
      } else {
        setMessage({ kind: 'error', text: result.error });
      }
    } catch {
      setMessage({ kind: 'error', text: 'That file could not be read.' });
    }
  };

  const handleReset = async () => {
    if (!confirmReset) return;
    const status = await confirmReset();
    if (status !== 'saved') {
      setConfirmReset(null);
      setMessage({ kind: 'error', text: 'Progress was not cleared.' });
      return;
    }
    setConfirmReset(null);
    setMessage({ kind: 'ok', text: 'All progress is cleared on this browser.' });
  };

  return (
    <dialog
      ref={dialogRef}
      className="atlas-dialog m-auto max-h-[88vh] w-[min(92vw,600px)] max-w-none overflow-y-auto rounded-[6px] border border-linestrong bg-panel p-0 text-ivory"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className="flex items-start justify-between border-b border-line px-5 py-4 sm:px-6 sm:py-5">
        <h2 id={titleId} className="text-[22px] font-semibold leading-tight tracking-[-0.01em] text-ivory">
          Progress
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close progress"
          className="-mr-1 -mt-1 flex h-10 w-10 items-center justify-center text-mist transition-colors hover:text-brass"
        >
          <CloseIcon className="h-4.5 w-4.5" />
        </button>
      </div>

      <div className="px-5 py-5 sm:px-6">
        <p className="max-w-[54ch] text-[13.5px] leading-relaxed text-mist">
          This atlas tries to save your progress in this browser only, under{' '}
          <code className="font-mono text-[12px] text-brass/90">game-maps:progress:v1</code>. Export a copy before you
          clear site data or switch browsers.
        </p>

        {warning && <p role="alert" className="mt-3 text-ivory">{warning}</p>}

        <div className="mt-5 grid divide-y divide-line rounded-[4px] border border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {manifest.games.map((game) => {
            const done = counts(game.id);
            return (
              <div key={game.id} className="px-4 py-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: game.accent }} aria-hidden="true" />
                  <p className="text-[13px] font-semibold leading-tight text-ivory">{game.shortTitle}</p>
                </div>
                <dl className="mt-2.5 space-y-1 font-mono text-[11px] text-mist tabular">
                  <div className="flex justify-between gap-2">
                    <dt>Pins</dt>
                    <dd className="text-ivory/90">
                      {formatNumber(done.pins)} / {formatNumber(game.counts.pins)}
                    </dd>
                  </div>
                  {game.counts.hunts > 0 && (
                    <div className="flex justify-between gap-2">
                      <dt>Hunts</dt>
                      <dd className="text-ivory/90">
                        {formatNumber(done.hunts)} / {formatNumber(game.counts.hunts)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <dt>{game.id === 'fefw' ? 'Requests' : 'Quests'}</dt>
                    <dd className="text-ivory/90">
                      {formatNumber(done.quests)} / {formatNumber(game.counts.quests)}
                    </dd>
                  </div>
                </dl>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-primary btn-sm" onClick={handleExport}>
            <DownloadIcon className="h-4 w-4" />
            Export progress
          </button>
          <input
            ref={fileRef}
            id={inputId}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={handleFile}
          />
          <button type="button" className="btn btn-outline btn-sm" onClick={() => fileRef.current?.click()}>
            <UploadIcon className="h-4 w-4" />
            Import file
          </button>
          <button
            type="button"
            className="btn btn-quiet btn-sm ml-auto text-[#E19685] hover:text-[#F0B5A6]"
            onClick={() => setConfirmReset(() => resetAll)}
            disabled={!!confirmReset}
          >
            Reset all progress
          </button>
        </div>

        {confirmReset && (
          <div
            className="mt-4 rounded-[4px] border border-[#6B3F36] bg-[#231614] px-4 py-3.5"
            role="alertdialog"
            aria-label="Confirm resetting all progress"
          >
            <p className="text-[13px] text-ivory">Clear every tick on all three games? This cannot be undone.</p>
            <p className="mt-1 text-[12px] text-mist">Export first if you may want the list back.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-sm border border-[#8A4A3E] bg-[#3A1D19] text-[#F3D2C8] hover:bg-[#4A251F]"
                onClick={handleReset}
              >
                Yes, clear everything
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmReset(null)}>
                Keep my progress
              </button>
            </div>
          </div>
        )}

        <p
          role="status"
          aria-live="polite"
          className={`mt-4 min-h-[20px] text-[12.5px] ${message?.kind === 'error' ? 'text-[#E19685]' : 'text-brasslight'}`}
        >
          {message?.text ?? ''}
        </p>
      </div>
    </dialog>
  );
}