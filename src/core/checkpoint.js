export const DEFAULT_CHECKPOINT_KEY = "cge_bulk_checkpoint_v1";

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

export function createCheckpointStore(options = {}) {
  const key = options.key || DEFAULT_CHECKPOINT_KEY;
  const storage =
    options.storage ||
    (typeof localStorage !== "undefined" ? localStorage : createMemoryStorage());

  let state = load();

  function load() {
    try {
      const raw = storage.getItem(key);
      if (!raw) return { exportedIds: [], failedItems: [], updatedAt: null };
      const parsed = JSON.parse(raw);
      return {
        exportedIds: Array.isArray(parsed.exportedIds) ? parsed.exportedIds : [],
        failedItems: Array.isArray(parsed.failedItems) ? parsed.failedItems : [],
        updatedAt: parsed.updatedAt || null,
      };
    } catch {
      return { exportedIds: [], failedItems: [], updatedAt: null };
    }
  }

  function save() {
    state.updatedAt = new Date().toISOString();
    try {
      storage.setItem(key, JSON.stringify(state));
    } catch {
      // Abaikan quota error agar proses export tetap berjalan
    }
  }

  const exportedSet = new Set(state.exportedIds);

  return {
    isExported: (id) => exportedSet.has(id),
    markExported(id) {
      if (!exportedSet.has(id)) {
        exportedSet.add(id);
        state.exportedIds.push(id);
      }
      state.failedItems = state.failedItems.filter((f) => f.id !== id);
      save();
    },
    markFailed(id, title, error) {
      state.failedItems = state.failedItems.filter((f) => f.id !== id);
      state.failedItems.push({
        id,
        title: title || "Untitled",
        error: String(error || "Unknown error"),
        at: new Date().toISOString(),
      });
      save();
    },
    getPending(items, skipExported = true) {
      if (!skipExported) return items.slice();
      return items.filter((item) => !exportedSet.has(item.id));
    },
    getSummary() {
      return {
        exportedCount: exportedSet.size,
        failedCount: state.failedItems.length,
        failedItems: state.failedItems.slice(),
        updatedAt: state.updatedAt,
      };
    },
    clear() {
      exportedSet.clear();
      state = { exportedIds: [], failedItems: [], updatedAt: null };
      try {
        storage.removeItem(key);
      } catch {
        // noop
      }
    },
  };
}
