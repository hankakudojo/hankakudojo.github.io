// Records live in this browser only (README「記録」): JSON values under one key prefix.
// When storage is blocked or full, the app keeps working from memory for the visit.

export interface Store {
  get<T>(key: string, fallback: T): T;
  set(key: string, value: unknown): void;
  remove(key: string): void;
}

type Backend = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStorage(): Backend | null {
  try {
    const s = globalThis.localStorage;
    s.setItem("__probe__", "1");
    s.removeItem("__probe__");
    return s;
  } catch {
    return null;
  }
}

export function createStore(prefix: string, backend: Backend | null = browserStorage()): Store {
  // Storage is read every time, so a value another tab wrote is never overwritten with a stale one.
  // Only what could not be saved (storage blocked or full) is kept here, for this visit; null = removed.
  const unsaved = new Map<string, string | null>();
  const read = (key: string): string | null => {
    if (unsaved.has(key)) return unsaved.get(key) ?? null;
    try {
      return backend?.getItem(prefix + key) ?? null;
    } catch {
      return null;
    }
  };
  return {
    get<T>(key: string, fallback: T): T {
      const raw = read(key);
      if (raw === null) return fallback;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      const raw = JSON.stringify(value);
      try {
        if (!backend) throw new Error("no storage");
        backend.setItem(prefix + key, raw);
        unsaved.delete(key);
      } catch {
        unsaved.set(key, raw); // full or blocked: serve this visit from memory
      }
    },
    remove(key) {
      try {
        if (!backend) throw new Error("no storage");
        backend.removeItem(prefix + key);
        unsaved.delete(key);
      } catch {
        unsaved.set(key, null);
      }
    },
  };
}
