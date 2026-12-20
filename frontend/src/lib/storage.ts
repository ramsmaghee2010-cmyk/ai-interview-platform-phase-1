/**
 * sessionStorage wrapper. Every read and write is wrapped in try/catch; if storage is
 * unavailable we fall back to memory and report `available = false` so the UI can show a notice.
 */
export interface SafeStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  readonly available: boolean;
}

export function createSafeStorage(): SafeStorage {
  const memory = new Map<string, string>();
  let available = true;

  function backing(): Storage | null {
    try {
      const s = window.sessionStorage;
      s.setItem('__probe', '1');
      s.removeItem('__probe');
      return s;
    } catch {
      available = false;
      return null;
    }
  }

  return {
    get(key) {
      try {
        const s = backing();
        if (s) return s.getItem(key);
      } catch {
        available = false;
      }
      return memory.get(key) ?? null;
    },
    set(key, value) {
      try {
        const s = backing();
        if (s) {
          s.setItem(key, value);
          return;
        }
      } catch {
        available = false;
      }
      memory.set(key, value);
    },
    remove(key) {
      try {
        const s = backing();
        if (s) s.removeItem(key);
      } catch {
        available = false;
      }
      memory.delete(key);
    },
    get available() {
      return available;
    },
  };
}
