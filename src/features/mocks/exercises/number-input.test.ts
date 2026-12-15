import { describe, expect, it } from 'vitest';
import { parseNumberInput, withinTolerance } from './number-input';

describe('parseNumberInput: accepted', () => {
  const accepted: [string, number][] = [
    ['1,000', 1000],
    ['1e6', 1_000_000],
    ['2.5k', 2500],
    ['3M', 3_000_000],
    ['12 k', 12_000],
    ['.5', 0.5],
    ['-40', -40],
    ['1.2b', 1_200_000_000],
    // more shapes the rules allow
    ['0', 0],
    ['42', 42],
    ['0.5', 0.5],
    ['1,000,000', 1_000_000],
    ['1,000.5', 1000.5],
    ['-1,000', -1000],
    ['-.5', -0.5],
    ['1e-3', 0.001],
    ['1.5K', 1500],
    ['2 M', 2_000_000],
    ['3B', 3_000_000_000],
    ['.5k', 500],
    ['-2.5k', -2500],
    ['1,000k', 1_000_000],
    ['  7  ', 7],
    ['\n12\n', 12],
    ['\t1,000 \t', 1000],
  ];
  it.each(accepted)('%j is %d', (text, value) => {
    expect(parseNumberInput(text)).toBeCloseTo(value, 9);
  });

  it('gives exact values for the plan examples', () => {
    expect(parseNumberInput('1,000')).toBe(1000);
    expect(parseNumberInput('1e6')).toBe(1_000_000);
    expect(parseNumberInput('2.5k')).toBe(2500);
    expect(parseNumberInput('3M')).toBe(3_000_000);
    expect(parseNumberInput('12 k')).toBe(12_000);
    expect(parseNumberInput('.5')).toBe(0.5);
    expect(parseNumberInput('-40')).toBe(-40);
    expect(parseNumberInput('1.2b')).toBe(1_200_000_000);
  });

  it('accepts a long digit run that still fits a number', () => {
    const value = parseNumberInput('1'.repeat(300));
    expect(value).not.toBeNull();
    expect(Number.isFinite(value)).toBe(true);
  });
});

describe('parseNumberInput: not a number yet', () => {
  const rejected = [
    '',
    ' ',
    '\n',
    '-',
    '.',
    '-.',
    ',',
    'abc',
    'k',
    'M',
    '1,00',
    '1,0000',
    ',100',
    '1,,000',
    '1,000,00',
    '1e400',
    '-1e400',
    'Infinity',
    '-Infinity',
    'NaN',
    '5kk',
    '5km',
    '12 kk',
    '12 x',
    '1k2',
    '--5',
    '+5',
    '1.2.3',
    '1e',
    'e5',
    '1 000',
    '$5',
    '5%',
    '1/2',
    '0x10',
    // other scripts and lookalikes
    '١٢٣', // Arabic-Indic digits
    '１２３', // fullwidth digits
    '१२३', // Devanagari digits
    '１k',
    '5 ｋ', // fullwidth k
    '−5', // minus sign (U+2212), not a hyphen
    // huge values that overflow to Infinity
    '1e308k',
    '1e308b',
    '9'.repeat(400),
    '-' + '9'.repeat(400),
  ];
  it.each(rejected)('%j is null', (text) => {
    expect(parseNumberInput(text)).toBeNull();
  });

  it('is null for a very long string of letters, quickly', () => {
    const started = Date.now();
    expect(parseNumberInput('a'.repeat(100_000))).toBeNull();
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it('is null for a very long near-miss, without catastrophic backtracking', () => {
    const started = Date.now();
    expect(parseNumberInput('1,'.repeat(50_000))).toBeNull();
    expect(parseNumberInput('1'.repeat(100_000) + 'x')).toBeNull();
    expect(parseNumberInput(' '.repeat(100_000) + 'x')).toBeNull();
    expect(parseNumberInput('1,000'.repeat(20_000) + ',')).toBeNull();
    expect(Date.now() - started).toBeLessThan(2000);
  });

  it('is null for a million-digit number, since it overflows', () => {
    expect(parseNumberInput('9'.repeat(1_000_000))).toBeNull();
  });
});

describe('parseNumberInput: safety', () => {
  const samples = [
    '',
    ' ',
    '-',
    'abc',
    '1,00',
    '1e400',
    'Infinity',
    '5kk',
    '1,000',
    '2.5k',
    '.5',
    '1e6',
    '\u0000',
    '‮5',
    '5​',
    '__proto__',
    'constructor',
    '1e1e1',
    '١٢٣',
    '1,000,000,000,000,000,000,000k',
    '1e999999999999',
    '0.' + '0'.repeat(5000) + '1',
    '-0',
    '0e0',
  ];

  it('never throws, and returns either null or a finite number', () => {
    for (const text of samples) {
      let result: number | null = null;
      expect(() => {
        result = parseNumberInput(text);
      }, text).not.toThrow();
      expect(result === null || Number.isFinite(result), text).toBe(true);
    }
  });

  it('never returns NaN or an infinity', () => {
    for (const text of samples) {
      const result = parseNumberInput(text);
      expect(Number.isNaN(result), text).toBe(false);
      expect(result === Infinity || result === -Infinity, text).toBe(false);
    }
  });

  it('gives no number for a rejected string, so nothing can pass a check', () => {
    for (const text of ['', '-', 'abc', '1,00', '1e400', 'Infinity', '5kk']) {
      const parsed = parseNumberInput(text);
      expect(parsed, text).toBeNull();
      expect(parsed !== null && withinTolerance(parsed, 1000, 1), text).toBe(false);
    }
  });

  it('gives the same result when called twice on the same text', () => {
    for (const text of ['1,000', '2.5k', 'abc', '1e400']) {
      expect(parseNumberInput(text)).toBe(parseNumberInput(text));
    }
  });
});

describe('withinTolerance', () => {
  it('is true inside the band and false outside, per the plan examples', () => {
    expect(withinTolerance(108, 100, 0.1)).toBe(true);
    expect(withinTolerance(111, 100, 0.1)).toBe(false);
    expect(withinTolerance(-95, -100, 0.1)).toBe(true);
  });

  it('is two-sided', () => {
    expect(withinTolerance(92, 100, 0.1)).toBe(true);
    expect(withinTolerance(89, 100, 0.1)).toBe(false);
    expect(withinTolerance(-111, -100, 0.1)).toBe(false);
    expect(withinTolerance(-89, -100, 0.1)).toBe(false);
  });

  it('includes the edge of the band', () => {
    expect(withinTolerance(110, 100, 0.1)).toBe(true);
    expect(withinTolerance(90, 100, 0.1)).toBe(true);
  });

  it('scales the band with the size of the answer', () => {
    expect(withinTolerance(2100, 2000, 0.1)).toBe(true);
    expect(withinTolerance(2201, 2000, 0.1)).toBe(false);
    expect(withinTolerance(1.05, 1, 0.1)).toBe(true);
    expect(withinTolerance(1.2, 1, 0.1)).toBe(false);
  });

  it('allows only the 1e-9 rounding slack for a tolerance of 0', () => {
    expect(withinTolerance(100, 100, 0)).toBe(true);
    expect(withinTolerance(100 + 5e-10, 100, 0)).toBe(true);
    expect(withinTolerance(100 + 1e-7, 100, 0)).toBe(false);
    expect(withinTolerance(0, 0, 0)).toBe(true);
    expect(withinTolerance(1e-10, 0, 0)).toBe(true);
    expect(withinTolerance(1e-6, 0, 0)).toBe(false);
  });

  it('allows up to twice the answer for a tolerance of 1', () => {
    expect(withinTolerance(200, 100, 1)).toBe(true);
    expect(withinTolerance(0, 100, 1)).toBe(true);
    expect(withinTolerance(201, 100, 1)).toBe(false);
  });

  it('rejects NaN and infinities', () => {
    expect(withinTolerance(NaN, 100, 0.1)).toBe(false);
    expect(withinTolerance(Infinity, 100, 0.1)).toBe(false);
    expect(withinTolerance(-Infinity, 100, 0.1)).toBe(false);
    expect(withinTolerance(Infinity, 100, 1)).toBe(false);
  });
});
