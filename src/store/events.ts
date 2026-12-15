import { v7 as uuidv7 } from 'uuid';
import { z } from 'zod';
import { StoreError } from './errors';

export const EVENT_TYPES = [
  'lesson.step',
  'lesson.check',
  'lesson.puzzle',
  'lesson.probe',
  'active',
  'lesson.done',
  'review.item',
  'review.session',
  'quiz.start',
  'quiz.answer',
  'quiz.done',
  'heuristic.saved',
  'pref.example_lang',
  'mock.step',
  'mock.done',
  'story.saved',
  'story.deleted',
  'research.saved',
  'research.deleted',
  'reset',
] as const;

export const PAYLOAD_MAX_BYTES = 16384;
export const IMPORT_MAX_BYTES = 26214400; // 25 MB
export const IMPORT_MAX_EVENTS = 50000;
export const LIST_UNSYNCED_DEFAULT = 500;

const id = z.string().min(1).max(200);
const attempt = z.number().int().min(1);
const hintsUsed = z.union([z.literal(0), z.literal(1), z.literal(2)]);
const response = z.union([z.string(), z.boolean(), z.record(z.string(), z.string())]);
const jsonObject = z.record(z.string(), z.json());

/** Payload schemas are loose objects, so extra keys survive. */
const PAYLOADS = {
  'lesson.step': z.looseObject({ lesson: id, stepId: id, stepKind: id }),
  'lesson.check': z.looseObject({
    lesson: id,
    checkId: id,
    correct: z.boolean(),
    attempt,
    again: z.boolean(),
    hintsUsed: hintsUsed.optional(),
    revealed: z.boolean().optional(),
    response: response.optional(),
  }),
  'lesson.puzzle': z.looseObject({
    lesson: id,
    puzzleId: id,
    correct: z.boolean(),
    attempt,
    hintsUsed,
    revealed: z.boolean(),
  }),
  'lesson.probe': z.looseObject({
    lesson: id,
    probeId: id,
    rating: z.enum(['missed', 'partly', 'nailed']),
  }),
  active: z.looseObject({
    where: z.enum(['lesson', 'review', 'quiz', 'mock', 'stories']),
    itemId: id,
    seconds: z.number().int().min(1).max(60),
  }),
  'lesson.done': z.looseObject({ lesson: id }),
  'review.item': z.looseObject({
    lesson: id,
    itemId: id,
    result: z.enum(['again', 'good']),
    hintsUsed,
    revealed: z.boolean(),
  }),
  'review.session': z.looseObject({ itemCount: z.number().int().min(0) }),
  'quiz.start': z.looseObject({
    quizId: id,
    mode: z.enum(['daily', 'test', 'diagnostic']),
    scope: z.discriminatedUnion('kind', [
      z.looseObject({ kind: z.literal('unit'), course: id, unit: id }),
      z.looseObject({ kind: z.literal('course'), course: id }),
      z.looseObject({ kind: z.literal('all') }),
    ]),
    questionIds: z.array(id).min(1).max(100),
  }),
  'quiz.answer': z.looseObject({
    quizId: id,
    questionId: id,
    lesson: id,
    response,
    correct: z.boolean(),
  }),
  'quiz.done': z.looseObject({
    quizId: id,
    score: z.number().int().min(0),
    passed: z.boolean().optional(),
  }),
  'heuristic.saved': z.looseObject({ lesson: id, ruleId: id }),
  'pref.example_lang': z.looseObject({ lang: z.enum(['pseudo', 'python', 'javascript', 'go']) }),
  'mock.step': z.looseObject({ mockId: id, runId: id, step: id, answer: z.json() }),
  'mock.done': z.looseObject({
    mockId: id,
    runId: id,
    mode: z.enum(['practice', 'mock']),
    selfScores: z.record(z.string(), z.number()),
  }),
  'story.saved': z.looseObject({ storyId: id, fields: jsonObject }),
  'story.deleted': z.looseObject({ storyId: id }),
  'research.saved': z.looseObject({ companyId: id, fields: jsonObject }),
  'research.deleted': z.looseObject({ companyId: id }),
  reset: z.looseObject({ cutoff: z.record(z.string(), z.number().int().min(0)) }),
} satisfies Record<(typeof EVENT_TYPES)[number], z.ZodType>;

export type EventType = (typeof EVENT_TYPES)[number];
/** Only the store writes `reset`. */
export type AppendableType = Exclude<EventType, 'reset'>;
export type PayloadOf<T extends EventType> = z.infer<(typeof PAYLOADS)[T]>;
export type NewEvent<T extends AppendableType = AppendableType> = { type: T; payload: PayloadOf<T> };
export interface WireEvent {
  id: string;
  device: string;
  seq: number;
  type: string;
  payload: unknown;
  at: number;
  day: string;
}
export type StoredEvent<T extends EventType = EventType> = T extends EventType
  ? Omit<WireEvent, 'type' | 'payload'> & { type: T; payload: PayloadOf<T> }
  : never;
export type ViewEvent = StoredEvent<AppendableType>;

const KNOWN_TYPES: ReadonlySet<string> = new Set(EVENT_TYPES);
const textEncoder = new TextEncoder();

function isKnownType(type: string): type is EventType {
  return KNOWN_TYPES.has(type);
}

function describeIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return 'invalid';
  const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
  return `${path}${issue.message}`;
}

/** Validates a payload for an appendable type. Throws StoreError `payload-too-large` or `invalid-event`. */
export function checkPayload<T extends AppendableType>(type: T, payload: unknown): PayloadOf<T> {
  let json: string | undefined;
  try {
    json = JSON.stringify(payload);
  } catch (cause) {
    throw new StoreError('invalid-event', `${type}: payload is not JSON`, { cause });
  }
  if (json === undefined) throw new StoreError('invalid-event', `${type}: payload is not JSON`);
  if (textEncoder.encode(json).byteLength > PAYLOAD_MAX_BYTES) {
    throw new StoreError('payload-too-large', `${type}: payload is over ${PAYLOAD_MAX_BYTES} bytes`);
  }
  if (!Object.hasOwn(PAYLOADS, type) || (type as string) === 'reset') {
    throw new StoreError('invalid-event', `${type}: not an appendable event type`);
  }
  const schema: z.ZodType = PAYLOADS[type];
  const result = schema.safeParse(payload);
  if (!result.success) {
    throw new StoreError('invalid-event', `${type}: ${describeIssue(result.error)}`);
  }
  return result.data as PayloadOf<T>;
}

const REAL_DAY = z.string().refine((value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}, 'not a real YYYY-MM-DD date');

const ENVELOPE = z.object({
  id: z.uuidv7(),
  device: z.string().min(1).max(64),
  seq: z.number().int().min(1),
  type: z.string().regex(/^[a-z]+(\.[a-z_]+)*$/),
  payload: z.unknown(),
  at: z.number().int().min(0),
  day: REAL_DAY,
});

const APPEND_ENVELOPE = ENVELOPE.pick({ id: true, type: true, at: true, day: true });

/** Checks the envelope fields of an event a caller wants to append, with the rules `parseWire` uses. */
export function checkEnvelope(e: { id: unknown; type: unknown; at: unknown; day: unknown }): void {
  const result = APPEND_ENVELOPE.safeParse(e);
  if (!result.success) {
    throw new StoreError('invalid-event', `envelope: ${describeIssue(result.error)}`);
  }
}

/** Validates one event from the wire or an import file. Unknown types pass with `known: false`. */
export function parseWire(
  raw: unknown,
): { ok: true; event: WireEvent; known: boolean } | { ok: false; error: string } {
  const envelope = ENVELOPE.safeParse(raw);
  if (!envelope.success) return { ok: false, error: describeIssue(envelope.error) };
  const { id, device, seq, type, payload, at, day } = envelope.data;
  const event: WireEvent = { id, device, seq, type, payload, at, day };
  if (!isKnownType(type)) return { ok: true, event, known: false };
  const result = PAYLOADS[type].safeParse(payload);
  if (!result.success) return { ok: false, error: `${type}: ${describeIssue(result.error)}` };
  return { ok: true, event, known: true };
}

const SEQ_LIMIT = 0x100000000; // v7's counter is 32 bits wide
let lastMsecs = -1;
let lastSeq = 0;

/**
 * A UUID v7 whose timestamp is `at`, so IDs sort by creation time. IDs from one page are strictly
 * ascending even within the same millisecond, or when `at` goes backwards (clock adjustments).
 * uuid skips its own monotonic state when given options, so this keeps its own.
 */
export function newEventId(at: number): string {
  let msecs = at;
  let seq: number;
  if (at <= lastMsecs) {
    msecs = lastMsecs;
    seq = lastSeq + 1;
    if (seq >= SEQ_LIMIT) {
      msecs += 1;
      seq = 0;
    }
  } else {
    // Start in the lower half of the range so later increments have room.
    seq = crypto.getRandomValues(new Uint32Array(1))[0]! & 0x7fffffff;
  }
  lastMsecs = msecs;
  lastSeq = seq;
  return uuidv7({ msecs, seq });
}
