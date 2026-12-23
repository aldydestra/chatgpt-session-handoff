export const SETTINGS_STORAGE_KEY = "cge_ui_settings_v1";

export function loadSettings(storage) {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof localStorage !== "undefined"
          ? localStorage
          : null;
    if (!store) return null;
    const raw = store.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : null;
  } catch {
    return null;
  }
}

export function saveSettings(settings, storage) {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof localStorage !== "undefined"
          ? localStorage
          : null;
    if (!store || !settings || typeof settings !== "object") return false;
    store.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function clearSettings(storage) {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof localStorage !== "undefined"
          ? localStorage
          : null;
    if (!store) return false;
    store.removeItem(SETTINGS_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
