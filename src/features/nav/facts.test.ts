// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  EMPTY_FACTS,
  MORE_ITEMS,
  accountItem,
  isCurrent,
  mainNavItems,
  moreIsCurrent,
  tabItems,
} from './facts';
import { FULL_FACTS, LONG_FACTS, MVP_FACTS } from './testing/facts';

const CURRENT_MAIN = [
  ['/', 'Path'],
  ['/courses', 'Courses'],
  ['/review', 'Review'],
  ['/daily', 'Daily quiz'],
  ['/test-yourself', 'Test yourself'],
  ['/mock', 'Mock'],
  ['/progress', 'Progress'],
  ['/cheat-sheet', 'Cheat sheet'],
  ['/faq', 'FAQ'],
  ['/stories', 'Stories'],
  ['/settings', 'Settings'],
];

describe('mainNavItems', () => {
  it('matches the current frame list and has no counts without facts', () => {
    const items = mainNavItems(EMPTY_FACTS);
    expect(items.map((i) => [i.href, i.label])).toEqual(CURRENT_MAIN);
    for (const i of items) expect(i).not.toHaveProperty('count');
  });
  it('adds counts and hidden hints for Review and Cheat sheet', () => {
    const items = mainNavItems(FULL_FACTS);
    expect(items.find((i) => i.label === 'Review')).toMatchObject({ count: 7, hint: 'due' });
    expect(items.find((i) => i.label === 'Cheat sheet')).toMatchObject({ count: 12, hint: 'saved' });
  });
  it('shows no count at zero', () => {
    const items = mainNavItems({ ...EMPTY_FACTS, reviewDue: { lessons: [] }, cheatSheet: { count: 0, latest: null } });
    for (const i of items) expect(i).not.toHaveProperty('count');
    expect(mainNavItems(MVP_FACTS).find((i) => i.label === 'Cheat sheet')).not.toHaveProperty('count');
  });
});

describe('accountItem', () => {
  it('asks to sign in without a username', () => {
    expect(accountItem(EMPTY_FACTS)).toEqual({ href: '/account', label: 'Sign in to sync' });
  });
  it('shows the username', () => {
    expect(accountItem(FULL_FACTS)).toEqual({ href: '/account', label: 'mhonn', hint: 'account' });
  });
});

describe('tabItems and MORE_ITEMS', () => {
  it('has four tabs with the Review count', () => {
    const tabs = tabItems(FULL_FACTS);
    expect(tabs.map((t) => t.label)).toEqual(['Path', 'Courses', 'Review', 'Mock']);
    expect(tabs[2]).toMatchObject({ count: 7, hint: 'due' });
    expect(tabItems(EMPTY_FACTS)[2]).not.toHaveProperty('count');
  });
  it('lists the More items in order', () => {
    expect(MORE_ITEMS.map((i) => i.label)).toEqual([
      'Test yourself',
      'Progress',
      'FAQ',
      'Cheat sheet',
      'Stories',
      'Settings',
      'Account',
    ]);
  });
});

describe('isCurrent and moreIsCurrent', () => {
  it('matches the page or a child, and Path only at the root', () => {
    expect(isCurrent('/', '/')).toBe(true);
    expect(isCurrent('/', '/courses')).toBe(false);
    expect(isCurrent('/courses', '/courses/ds')).toBe(true);
    expect(isCurrent('/review', '/reviewer')).toBe(false);
  });
  it('marks More for its own pages only', () => {
    expect(moreIsCurrent('/settings')).toBe(true);
    expect(moreIsCurrent('/faq/x')).toBe(true);
    expect(moreIsCurrent('/')).toBe(false);
    expect(moreIsCurrent('/review')).toBe(false);
  });
});

describe('fixtures', () => {
  it('has the documented shapes', () => {
    expect(FULL_FACTS.reviewDue?.lessons).toHaveLength(7);
    expect(FULL_FACTS.cheatSheet?.count).toBe(12);
    expect(FULL_FACTS.streak).toBe(12);
    expect(LONG_FACTS.username).toHaveLength(32);
    expect(LONG_FACTS.cheatSheet?.latest).toHaveLength(140);
    expect(LONG_FACTS.cheatSheet?.count).toBe(999);
  });
});
