/**
 * sessionStorage-backed session store (FND-A4, S0-01). The server record is authoritative;
 * the draft is only a convenience mirror so refresh and back keep entered data.
 */
import { createSafeStorage, type SafeStorage } from '@/lib/storage';
import { EMPTY_DRAFT, type Draft, type SessionRef } from './types';

const SESSION_KEY = 'aip.session';
const DRAFT_KEY = 'aip.draft';

export interface SessionStore {
  readonly storage: SafeStorage;
  loadSession(): SessionRef | null;
  saveSession(ref: SessionRef): void;
  loadDraft(): Draft;
  saveDraft(draft: Draft): void;
  clear(): void;
}

export function createSessionStore(storage: SafeStorage = createSafeStorage()): SessionStore {
  return {
    storage,
    loadSession() {
      try {
        const raw = storage.get(SESSION_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<SessionRef>;
        return typeof parsed.id === 'string' && typeof parsed.token === 'string'
          ? { id: parsed.id, token: parsed.token }
          : null;
      } catch {
        return null;
      }
    },
    saveSession(ref) {
      storage.set(SESSION_KEY, JSON.stringify(ref));
    },
    loadDraft() {
      try {
        const raw = storage.get(DRAFT_KEY);
        if (!raw) return structuredClone(EMPTY_DRAFT);
        const parsed = JSON.parse(raw) as Partial<Draft>;
        return {
          profile: { ...EMPTY_DRAFT.profile, ...(parsed.profile ?? {}) },
          setup: { ...EMPTY_DRAFT.setup, ...(parsed.setup ?? {}) },
        };
      } catch {
        return structuredClone(EMPTY_DRAFT);
      }
    },
    saveDraft(draft) {
      storage.set(DRAFT_KEY, JSON.stringify(draft));
    },
    clear() {
      storage.remove(SESSION_KEY);
      storage.remove(DRAFT_KEY);
    },
  };
}
