import { beforeEach, describe, expect, test } from 'vitest';
import { ImportError } from './errors';
import type { ImportErrorReason } from './errors';
import { ev, resetFixtures } from './testing/fixtures';
import { buildExport, exportFileName, parseExport } from './transfer';

beforeEach(() => resetFixtures());

function rejection(text: string): ImportError {
  try {
    parseExport(text);
  } catch (e) {
    return e as ImportError;
  }
  throw new Error('expected a rejection');
}

const rows = () => [
  ev('lesson.step', { lesson: 'hm-1', stepId: 's1', stepKind: 'read' }),
  ev('lesson.step', { lesson: 'hm-1', stepId: 's2', stepKind: 'read' }),
  ev('lesson.done', { lesson: 'hm-1' }),
];

describe('transfer', () => {
  test('an export parses back to the same rows', () => {
    const r = rows();
    expect(parseExport(JSON.stringify(buildExport(r, 'dev-a', 5)))).toEqual(r);
  });

  test('exportFileName uses the day in the given zone', () => {
    expect(exportFileName(Date.UTC(2026, 11, 13, 12), 'UTC')).toBe('swekrunch-progress-2026-12-13.json');
  });

  test.each<[string, string, ImportErrorReason]>([
    ['not json', 'not json {', 'not-json'],
    ['other object', '{"hello":1}', 'wrong-format'],
    ['array', '[]', 'wrong-format'],
    ['newer version', JSON.stringify({ ...buildExport(rows(), 'd', 1), version: 2 }), 'newer-version'],
  ])('%s is rejected', (_name, text, reason) => {
    expect(rejection(text).reason).toBe(reason);
  });

  test('bad events reject the whole file with a count', () => {
    const bad = [
      ...rows(),
      { ...ev('lesson.done', { lesson: 'x' }), seq: -1 },
      { ...ev('lesson.done', { lesson: 'y' }), day: '2026-13-40' },
    ];
    const error = rejection(JSON.stringify(buildExport(bad, 'd', 1)));
    expect(error.reason).toBe('invalid-events');
    expect(error.invalidCount).toBe(2);
  });

  test('more than 50,000 events is too large', () => {
    const text = JSON.stringify({ ...buildExport([], 'd', 1), events: new Array(50001).fill(0) });
    expect(rejection(text).reason).toBe('too-large');
  });
});
