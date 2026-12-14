import { beforeEach, describe, expect, test } from 'vitest';
import { ev, resetFixtures, runView } from '../testing/fixtures';
import { prefsView } from './basics';

beforeEach(resetFixtures);

describe('prefsView', () => {
  test('defaults to pseudo', () => {
    expect(runView(prefsView, [])).toEqual({ exampleLang: 'pseudo' });
  });
  test('the latest choice wins', () => {
    const events = [ev('pref.example_lang', { lang: 'python' }), ev('pref.example_lang', { lang: 'go' })];
    expect(runView(prefsView, events)).toEqual({ exampleLang: 'go' });
  });
  test('later by time beats later arrival across devices', () => {
    const go = ev('pref.example_lang', { lang: 'go' }, { at: 2000, device: 'dev-b' });
    const py = ev('pref.example_lang', { lang: 'python' }, { at: 1000, device: 'dev-a' });
    expect(runView(prefsView, [go, py])).toEqual({ exampleLang: 'go' });
  });
});
