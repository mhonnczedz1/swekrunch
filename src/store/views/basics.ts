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
