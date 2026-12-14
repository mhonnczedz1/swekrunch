import { defineView } from './define';

export interface SummaryView {
  events: number; // visible events
  lastAt: number | null;
}

export const summaryView = defineView({
  name: 'summary',
  compute(events): SummaryView {
    const last = events[events.length - 1];
    return { events: events.length, lastAt: last ? last.at : null };
  },
});

export interface PrefsView {
  exampleLang: 'pseudo' | 'python' | 'javascript' | 'go';
}

export const prefsView = defineView({
  name: 'prefs',
  compute(events): PrefsView {
    let exampleLang: PrefsView['exampleLang'] = 'pseudo';
    for (const e of events) {
      if (e.type === 'pref.example_lang') exampleLang = e.payload.lang; // (at, id) order: the last wins
    }
    return { exampleLang };
  },
});
