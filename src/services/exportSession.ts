import type { SessionRecord } from '../types';

/**
 * Research export. Produces files only on the researcher's own device.
 * Contents: session metadata, the interaction events, and the optional
 * reflection text. No video, images, landmarks or gaze coordinates exist
 * in the log, so none can be exported.
 */

const CSV_COLUMNS = ['sessionId', 'seq', 'type', 'time', 'elapsedMs', 'data'] as const;

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toJSON(sessions: SessionRecord[]): string {
  return JSON.stringify(
    {
      format: 'look-closer-research-export',
      formatVersion: 1,
      exportedAt: new Date().toISOString(),
      note: 'Interaction events only. No webcam video, images, face landmarks or gaze coordinates are recorded.',
      sessions,
    },
    null,
    2,
  );
}

export function toCSV(sessions: SessionRecord[]): string {
  const rows: string[] = [CSV_COLUMNS.join(',')];
  for (const s of sessions) {
    for (const e of s.events) {
      rows.push([e.sessionId, e.seq, e.type, e.time, e.elapsedMs, e.data].map(csvCell).join(','));
    }
    if (s.reflection) {
      rows.push([s.sessionId, '', 'reflection_text', s.endedAt ?? '', '', { text: s.reflection }].map(csvCell).join(','));
    }
  }
  return rows.join('\r\n');
}

export function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportFilename(sessions: SessionRecord[], ext: 'json' | 'csv'): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const label = sessions.length === 1 ? sessions[0].sessionId : `${sessions.length}-sessions`;
  return `look-closer_${label}_${stamp}.look-closer-export.${ext}`;
}
