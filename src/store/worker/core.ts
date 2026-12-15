import { PAYLOAD_MAX_BYTES, checkEnvelope, checkPayload, parseWire } from '../events';
import type { AppendableType, StoredEvent, ViewEvent, WireEvent } from '../events';
import { StoreError } from '../errors';
import { compareEvents, effectiveCutoff, isHidden, visibleEvents } from '../log';
import { MIGRATIONS, runMigrations } from './migrations';
import type { Migration, Sqlite3Db } from './migrations';

export interface PendingEvent {
  id: string;
  type: AppendableType;
  payload: unknown;
  at: number;
  day: string;
}

interface Row {
  id: string;
  device: string;
  seq: number;
  type: string;
  payload: string;
  at: number;
  day: string;
}

const SQLITE_FULL = 13;
const textEncoder = new TextEncoder();

function toWire(row: Row): WireEvent {
  return { id: row.id, device: row.device, seq: row.seq, type: row.type, payload: JSON.parse(row.payload), at: row.at, day: row.day };
}

/** Turns SQLITE_FULL and QuotaExceededError into `quota`; anything else passes through. */
function translate(error: unknown): unknown {
  if (error instanceof StoreError) return error;
  const e = error as { resultCode?: number; name?: string; cause?: { name?: string } } | null;
  if (e && (e.resultCode === SQLITE_FULL || e.name === 'QuotaExceededError' || e.cause?.name === 'QuotaExceededError')) {
    return new StoreError('quota', 'storage is full', { cause: error });
  }
  return error;
}

/** Index of the first element that sorts after `event`, so equal keys go last. */
function insertionIndex(list: readonly ViewEvent[], event: ViewEvent): number {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (compareEvents(list[mid]!, event) <= 0) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * The SQLite side of the store: tables, append, merge, meta, and the in-memory visible state. In-memory
 * state changes only after a commit, so a rollback leaves it as it was.
 */
export class StoreCore {
  private device: string;
  private lastSeq: number;
  private cutoff: Record<string, number>;
  private visibleList: readonly ViewEvent[];
  private versionCounter = 0;
  private readonly db: Sqlite3Db;
  private readonly afterWrite: (() => Promise<void>) | undefined;

  private constructor(db: Sqlite3Db, afterWrite: (() => Promise<void>) | undefined) {
    this.db = db;
    this.afterWrite = afterWrite;
    this.device = '';
    this.lastSeq = 0;
    this.cutoff = {};
    this.visibleList = [];
  }

  static open(
    db: Sqlite3Db,
    opts: { migrations?: readonly Migration[]; afterWrite?: () => Promise<void> } = {},
  ): StoreCore {
    runMigrations(db, opts.migrations ?? MIGRATIONS);
    const core = new StoreCore(db, opts.afterWrite);
    let device = core.readMeta('device');
    if (device === null) {
      device = crypto.randomUUID();
      core.writeMeta('device', device);
    }
    core.device = device;
    core.reload();
    core.versionCounter = 0;
    return core;
  }

  get deviceId(): string {
    return this.device;
  }

  visible(): readonly ViewEvent[] {
    return this.visibleList;
  }

  version(): number {
    return this.versionCounter;
  }

  allRows(): WireEvent[] {
    return this.selectRows('SELECT id, device, seq, type, payload, at, day FROM events ORDER BY device, seq');
  }

  listUnsynced(limit: number): WireEvent[] {
    return this.selectRows(
      'SELECT id, device, seq, type, payload, at, day FROM events WHERE synced = 0 ORDER BY device, seq LIMIT ?',
      [limit],
    );
  }

  countUnsynced(): number {
    return Number(this.db.selectValue('SELECT count(*) FROM events WHERE synced = 0'));
  }

  getMeta(key: string): string | null {
    return this.readMeta(key);
  }

  async setMeta(key: string, value: string): Promise<void> {
    await this.write(() => {
      this.writeMeta(key, value);
      return () => {};
    });
  }

  async markSynced(ids: readonly string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.write(() => {
      const stmt = this.db.prepare('UPDATE events SET synced = 1 WHERE id = ?');
      try {
        for (const id of ids) stmt.bind([id]).stepReset();
      } finally {
        stmt.finalize();
      }
      return () => {};
    });
  }

  async markAllUnsynced(): Promise<void> {
    await this.write(() => {
      this.db.exec('UPDATE events SET synced = 0');
      return () => {};
    });
  }

  async append(e: PendingEvent): Promise<StoredEvent> {
    checkEnvelope(e);
    const payload = checkPayload(e.type, e.payload);
    const existing = this.rowById(e.id);
    if (existing) return toWire(existing) as StoredEvent;

    const seq = this.lastSeq + 1;
    const stored = { id: e.id, device: this.device, seq, type: e.type, payload, at: e.at, day: e.day } as StoredEvent;
    await this.write(() => {
      const stmt = this.db.prepare(
        'INSERT INTO events (id, device, seq, type, payload, at, day, synced) VALUES (?, ?, ?, ?, ?, ?, ?, 0)',
      );
      try {
        stmt.bind([e.id, this.device, seq, e.type, JSON.stringify(payload), e.at, e.day]).stepReset();
      } finally {
        stmt.finalize();
      }
      this.writeMeta('last_seq', String(seq));
      return () => {
        this.lastSeq = seq;
        if (!isHidden(stored, this.cutoff)) {
          const next = this.visibleList.slice() as ViewEvent[];
          next.splice(insertionIndex(next, stored as ViewEvent), 0, stored as ViewEvent);
          this.visibleList = next;
        }
      };
    });
    return stored;
  }

  async merge(
    raw: readonly unknown[],
    source: 'sync' | 'import',
  ): Promise<{ added: number; rejected: number }> {
    let added = 0;
    let rejected = 0;
    await this.write(() => {
      added = 0;
      rejected = 0;
      let maxOwnSeq = this.lastSeq;
      const synced = source === 'sync' ? 1 : 0;
      const insert = this.db.prepare(
        'INSERT OR IGNORE INTO events (id, device, seq, type, payload, at, day, synced) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      );
      const byId = this.db.prepare('SELECT 1 FROM events WHERE id = ?');
      const bySeq = this.db.prepare('SELECT id FROM events WHERE device = ? AND seq = ?');
      try {
        for (const item of raw) {
          const parsed = parseWire(item);
          if (!parsed.ok) {
            rejected++;
            continue;
          }
          const event = parsed.event;
          const json = JSON.stringify(event.payload);
          if (json === undefined || textEncoder.encode(json).byteLength > PAYLOAD_MAX_BYTES) {
            rejected++;
            continue;
          }
          if (byId.bind([event.id]).step()) {
            byId.reset();
            if (event.device === this.device) maxOwnSeq = Math.max(maxOwnSeq, event.seq);
            continue; // already stored: a quiet no-op
          }
          byId.reset();
          const clash = bySeq.bind([event.device, event.seq]).step();
          bySeq.reset();
          if (clash) {
            rejected++;
            continue;
          }
          insert.bind([event.id, event.device, event.seq, event.type, json, event.at, event.day, synced]).stepReset();
          added++;
          if (event.device === this.device) maxOwnSeq = Math.max(maxOwnSeq, event.seq);
        }
      } finally {
        insert.finalize();
        byId.finalize();
        bySeq.finalize();
      }
      if (maxOwnSeq > this.lastSeq) this.writeMeta('last_seq', String(maxOwnSeq));
      return () => {
        this.lastSeq = maxOwnSeq;
        if (added > 0) {
          const rows = this.allRows();
          this.cutoff = effectiveCutoff(rows);
          this.visibleList = visibleEvents(rows);
        }
      };
    }, () => added > 0);
    return { added, rejected };
  }

  /**
   * Signed-in reset: appends a `reset` event covering everything seen so far, then deletes the rows it
   * covers (every `reset` event is kept). A repeat with the same ID changes nothing.
   */
  async reset(resetId: string, at: number, day: string): Promise<void> {
    checkEnvelope({ id: resetId, type: 'reset', at, day });
    if (this.rowById(resetId)) return;
    await this.write(() => {
      const cutoff: Record<string, number> = { ...this.cutoff };
      const highest = this.db.selectObjects('SELECT device, max(seq) AS seq FROM events GROUP BY device') as unknown as {
        device: string;
        seq: number;
      }[];
      for (const row of highest) cutoff[row.device] = Math.max(cutoff[row.device] ?? 0, Number(row.seq));
      cutoff[this.device] = Math.max(cutoff[this.device] ?? 0, this.lastSeq);
      const seq = this.lastSeq + 1;
      this.db.exec({
        sql: "INSERT INTO events (id, device, seq, type, payload, at, day, synced) VALUES (?, ?, ?, 'reset', ?, ?, ?, 0)",
        bind: [resetId, this.device, seq, JSON.stringify({ cutoff: Object.fromEntries(Object.entries(cutoff)) }), at, day],
      });
      for (const [device, max] of Object.entries(cutoff)) {
        this.db.exec({ sql: "DELETE FROM events WHERE device = ? AND seq <= ? AND type != 'reset'", bind: [device, max] });
      }
      this.writeMeta('last_seq', String(seq));
      return () => this.reload();
    });
  }

  /** Deletes every event and meta key, then starts a new device. A repeat with the same token is skipped. */
  async clear(token: string): Promise<void> {
    if (this.readMeta('last_clear') === token) return;
    await this.write(() => {
      const device = crypto.randomUUID();
      this.db.exec('DELETE FROM events');
      this.db.exec('DELETE FROM meta');
      this.writeMeta('device', device);
      this.writeMeta('last_seq', '0');
      this.writeMeta('last_clear', token);
      return () => {
        this.device = device;
        this.reload();
      };
    });
  }

  /**
   * Runs `body` in one transaction. `body` returns the in-memory commit step, which runs only after
   * COMMIT succeeds. `changed` says whether the version goes up (always, by default).
   */
  private async write(body: () => () => void, changed: () => boolean = () => true): Promise<void> {
    this.db.exec('BEGIN IMMEDIATE');
    let applyMemory: () => void;
    try {
      applyMemory = body();
      this.db.exec('COMMIT');
    } catch (error) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // Already rolled back by SQLite (for example after SQLITE_FULL).
      }
      throw translate(error);
    }
    applyMemory();
    if (changed()) this.versionCounter++;
    if (this.afterWrite) {
      try {
        await this.afterWrite();
      } catch (error) {
        this.reload();
        this.versionCounter++;
        throw error;
      }
    }
  }

  /** Rebuilds the in-memory state from the tables. */
  private reload(): void {
    const rows = this.allRows();
    this.cutoff = effectiveCutoff(rows);
    this.visibleList = visibleEvents(rows);
    this.lastSeq = Number(this.readMeta('last_seq') ?? 0);
  }

  private readMeta(key: string): string | null {
    const value = this.db.selectValue('SELECT value FROM meta WHERE key = ?', [key]);
    return value === undefined ? null : String(value);
  }

  private writeMeta(key: string, value: string): void {
    this.db.exec({ sql: 'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', bind: [key, value] });
  }

  private rowById(id: string): Row | undefined {
    const rows = this.db.selectObjects('SELECT id, device, seq, type, payload, at, day FROM events WHERE id = ?', [id]);
    return rows[0] as unknown as Row | undefined;
  }

  private selectRows(sql: string, bind?: unknown[]): WireEvent[] {
    const rows = this.db.selectObjects(sql, bind as never) as unknown as Row[];
    return rows.map(toWire);
  }
}
