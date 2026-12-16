import { IMPORT_MAX_EVENTS, PAYLOAD_MAX_BYTES, parseWire } from './events';
import type { WireEvent } from './events';
import { ImportError } from './errors';
import { localDay } from './day';

export interface ExportFile {
  format: 'swekrunch-events';
  version: 1;
  exportedAt: number;
  device: string;
  events: WireEvent[];
}

const textEncoder = new TextEncoder();

export function buildExport(rows: readonly WireEvent[], device: string, now: number): ExportFile {
  return { format: 'swekrunch-events', version: 1, exportedAt: now, device, events: [...rows] };
}

/** Validates an export file's text and returns its events. Throws ImportError; nothing is partial. */
export function parseExport(text: string): WireEvent[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ImportError('not-json', 0, 'the file is not JSON');
  }
  const file = data as { format?: unknown; version?: unknown; events?: unknown } | null;
  if (
    typeof file !== 'object' ||
    file === null ||
    Array.isArray(file) ||
    file.format !== 'swekrunch-events' ||
    !Array.isArray(file.events)
  ) {
    throw new ImportError('wrong-format', 0, 'this is not a SWEKrunch progress file');
  }
  if (typeof file.version !== 'number' || !Number.isFinite(file.version)) {
    throw new ImportError('wrong-format', 0, 'this is not a SWEKrunch progress file');
  }
  if (file.version > 1) {
    throw new ImportError('newer-version', 0, 'this file comes from a newer version of the app');
  }
  if (file.events.length > IMPORT_MAX_EVENTS) {
    throw new ImportError('too-large', 0, 'the file has too many events');
  }
  const events: WireEvent[] = [];
  let invalid = 0;
  for (const item of file.events) {
    const parsed = parseWire(item);
    const json = parsed.ok ? JSON.stringify(parsed.event.payload) : undefined;
    if (!parsed.ok || json === undefined || textEncoder.encode(json).byteLength > PAYLOAD_MAX_BYTES) {
      invalid++;
    } else {
      events.push(parsed.event);
    }
  }
  if (invalid > 0) throw new ImportError('invalid-events', invalid, `${invalid} events in the file are invalid`);
  return events;
}

export function exportFileName(now: number, timeZone?: string): string {
  return `swekrunch-progress-${localDay(now, timeZone)}.json`;
}
