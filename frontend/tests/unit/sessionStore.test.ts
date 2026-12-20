/** Session store, including the storage-unavailable fallback (FND-A4, S8-07). */
import { describe, expect, it } from 'vitest';
import { createSafeStorage } from '@/lib/storage';
import { createSessionStore } from '@/state/sessionStore';
import { EMPTY_DRAFT } from '@/state/types';

describe('session store', () => {
  it('round-trips session and draft through sessionStorage', () => {
    const store = createSessionStore();
    expect(store.loadSession()).toBeNull();
    store.saveSession({ id: 'sid', token: 'tok' });
    expect(store.loadSession()).toEqual({ id: 'sid', token: 'tok' });
    const draft = structuredClone(EMPTY_DRAFT);
    draft.profile.name = 'Asha Example';
    store.saveDraft(draft);
    expect(createSessionStore().loadDraft().profile.name).toBe('Asha Example');
    store.clear();
    expect(store.loadSession()).toBeNull();
    expect(store.loadDraft()).toEqual(EMPTY_DRAFT);
    expect(store.storage.available).toBe(true);
  });

  it('ignores corrupt stored data', () => {
    window.sessionStorage.setItem('aip.session', '{not json');
    window.sessionStorage.setItem('aip.draft', '42');
    const store = createSessionStore();
    expect(store.loadSession()).toBeNull();
    expect(store.loadDraft()).toEqual(EMPTY_DRAFT);
    window.sessionStorage.setItem('aip.session', JSON.stringify({ id: 1 }));
    expect(store.loadSession()).toBeNull();
  });

  it('falls back to memory when storage throws, and reports unavailable', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'sessionStorage')!;
    Object.defineProperty(window, 'sessionStorage', { configurable: true, get() { throw new DOMException('denied', 'SecurityError'); } });
    try {
      const store = createSessionStore(createSafeStorage());
      store.saveSession({ id: 'a', token: 'b' });
      expect(store.loadSession()).toEqual({ id: 'a', token: 'b' }); // memory fallback keeps working
      expect(store.storage.available).toBe(false);
      store.clear();
      expect(store.loadSession()).toBeNull();
    } finally {
      Object.defineProperty(window, 'sessionStorage', original);
    }
  });

  it('falls back when setItem throws (quota)', () => {
    const proto = Object.getPrototypeOf(window.sessionStorage) as Storage;
    const orig = proto.setItem;
    proto.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
    try {
      const s = createSafeStorage();
      s.set('k', 'v');
      expect(s.get('k')).toBe('v');
      expect(s.available).toBe(false);
    } finally {
      proto.setItem = orig;
    }
  });
});
