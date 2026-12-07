import { TUNING, type Tuning, type TuningKey } from "@/lib/our-zones/config";

/**
 * Tiny external store for the sandbox tuning values, shared by the module and
 * the panel. Persists to localStorage (per browser) so tweaks survive reloads.
 * Read via useSyncExternalStore: the server snapshot is always the defaults.
 */

const STORAGE_KEY = "dbp-sandbox:our-zones:tuning";
const KEYS = Object.keys(TUNING) as TuningKey[];

let current: Tuning | null = null;
const listeners = new Set<() => void>();

function load(): Tuning {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return TUNING;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return TUNING;

    const stored = parsed as Record<string, unknown>;
    return KEYS.reduce<Record<TuningKey, number>>(
      (acc, key) => {
        const value = stored[key];
        return {
          ...acc,
          [key]: typeof value === "number" && Number.isFinite(value) ? value : TUNING[key],
        };
      },
      { ...TUNING },
    );
  } catch {
    // Storage blocked or corrupt: fall back to defaults.
    return TUNING;
  }
}

function save(value: Tuning): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Storage unavailable (private mode etc.): keep values in memory only.
  }
}

function emit(): void {
  listeners.forEach((listener) => listener());
}

export const tuningStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  get(): Tuning {
    if (!current) current = load();
    return current;
  },

  getServer(): Tuning {
    return TUNING;
  },

  set(key: TuningKey, value: number): void {
    current = { ...tuningStore.get(), [key]: value };
    save(current);
    emit();
  },

  reset(key?: TuningKey): void {
    current = key ? { ...tuningStore.get(), [key]: TUNING[key] } : TUNING;
    save(current);
    emit();
  },
};

export function changedKeys(value: Tuning): TuningKey[] {
  return KEYS.filter((key) => value[key] !== TUNING[key]);
}
