let prefix = 'keyflow:';
let saving = true;

export function setStoragePrefix(value: string) {
  prefix = value;
}

/**
 * Preferences (theme, grid size, scrolling mode, keypath visibility, fonts) persist across browser and installed-PWA
 * sessions in localStorage. Values saved by earlier versions in sessionStorage are read
 * once and moved to localStorage.
 */
export function readPreference(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(prefix + key);
    if (saved !== null) return saved;
  } catch {
    // Fall through to the legacy session value.
  }
  try {
    const legacy = window.sessionStorage.getItem(prefix + key);
    if (legacy !== null) writePreference(key, legacy);
    return legacy;
  } catch {
    return null;
  }
}

/** Run `apply` without saving the preferences it sets: app defaults are not user choices. */
export function withoutSaving(apply: () => void) {
  saving = false;
  try { apply(); } finally { saving = true; }
}

export function writePreference(key: string, value: string) {
  if (!saving) return;
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(prefix + key, value);
  } catch {
    // Preferences still work when browser storage is unavailable.
  }
}
