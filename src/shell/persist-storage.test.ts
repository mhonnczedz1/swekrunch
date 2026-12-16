import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { requestPersistentStorage } from './persist-storage';

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

function stubStorage(persist: () => Promise<boolean>) {
  const fn = vi.fn(persist);
  vi.stubGlobal('navigator', { storage: { persist: fn } });
  return fn;
}

test("returns 'unsupported' when navigator.storage is undefined", async () => {
  vi.stubGlobal('navigator', {});
  expect(await requestPersistentStorage()).toBe('unsupported');
});

test("returns 'unsupported' when persist is missing", async () => {
  vi.stubGlobal('navigator', { storage: {} });
  expect(await requestPersistentStorage()).toBe('unsupported');
});

test("returns 'denied' when persist() rejects, without throwing", async () => {
  stubStorage(() => Promise.reject(new Error('no')));
  expect(await requestPersistentStorage()).toBe('denied');
});

test("returns 'denied' when persist() resolves false", async () => {
  stubStorage(() => Promise.resolve(false));
  expect(await requestPersistentStorage()).toBe('denied');
});

test("returns 'granted' when persist() resolves true", async () => {
  stubStorage(() => Promise.resolve(true));
  expect(await requestPersistentStorage()).toBe('granted');
});

test('a second call does not call persist() again', async () => {
  const persist = stubStorage(() => Promise.resolve(true));
  await requestPersistentStorage();
  await requestPersistentStorage();
  expect(persist).toHaveBeenCalledTimes(1);
});

test('does not throw when localStorage throws', async () => {
  const persist = stubStorage(() => Promise.resolve(true));
  const original = Storage.prototype.getItem;
  Storage.prototype.getItem = () => {
    throw new Error('blocked');
  };
  try {
    await expect(requestPersistentStorage()).resolves.toBe('granted');
    expect(persist).toHaveBeenCalledTimes(1);
  } finally {
    Storage.prototype.getItem = original;
  }
});
