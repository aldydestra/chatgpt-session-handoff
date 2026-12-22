export const API_BASE = "/backend-api";

export function parseConversationId(pathname) {
  const m = String(pathname || "").match(/\/c\/([0-9a-f-]{8,})/i);
  return m ? m[1] : null;
}

export function parseManualIds(rawText) {
  const seen = new Set();
  const ids = [];
  const tokens = String(rawText || "").split(/[\s,;]+/);
  for (const tok of tokens) {
    const trimmed = tok.trim();
    if (!trimmed) continue;
    const urlMatch = trimmed.match(/\/c\/([0-9a-f-]{8,})/i);
    const idMatch = urlMatch || trimmed.match(/^([0-9a-f]{8}-[0-9a-f-]{20,}|[0-9a-f-]{8,})$/i);
    if (!idMatch) continue;
    const id = idMatch[1];
    if (!seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  return ids;
}

export function createHeaders(deviceId = crypto.randomUUID()) {
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    "Oai-Device-Id": deviceId,
    "Oai-Language": "en-US",
  };
}

export async function fetchSessionToken() {
  const resp = await fetch("/api/auth/session");
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const session = await resp.json();
  if (!session?.accessToken) throw new Error("accessToken kosong");
  return session.accessToken;
}

export async function fetchConversation(cid, token, headers, fetcher = null, signal = null) {
  const url = `${API_BASE}/conversation/${cid}`;
  const init = { headers: { ...headers, Authorization: `Bearer ${token}` } };
  const resp = fetcher ? await fetcher.request(url, init, signal) : await fetch(url, init);
  if (!resp.ok) {
    if (resp.status === 429) {
      throw new Error("HTTP 429 (rate limit). Tunggu sebentar lalu jalankan ulang.");
    }
    if (resp.status === 404) {
      throw new Error("HTTP 404 (percakapan tidak ditemukan atau sedang terkunci / locked).");
    }
    throw new Error(`HTTP ${resp.status}`);
  }
  return resp.json();
}

export async function fetchConversationListPage({
  offset = 0,
  limit = 100,
  isArchived = false,
  token,
  headers,
  fetcher = null,
  signal = null,
}) {
  const qs = `offset=${offset}&limit=${limit}${isArchived ? "&is_archived=true" : ""}`;
  const url = `${API_BASE}/conversations?${qs}`;
  const init = { headers: { ...headers, Authorization: `Bearer ${token}` } };
  const resp = fetcher ? await fetcher.request(url, init, signal) : await fetch(url, init);
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  return resp.json();
}

export async function fetchAllConversationMeta({
  isArchived = false,
  pageSize = 100,
  token,
  headers,
  fetcher,
  signal = null,
  sleepFn = (ms) => new Promise((r) => setTimeout(r, ms)),
  onProgress = () => {},
}) {
  const items = [];
  let offset = 0;

  while (true) {
    if (signal?.aborted) throw new Error("Dibatalkan oleh pengguna");
    const data = await fetchConversationListPage({
      offset,
      limit: pageSize,
      isArchived,
      token,
      headers,
      fetcher,
      signal,
    });
    const pageItems = Array.isArray(data?.items) ? data.items : [];
    if (!pageItems.length) break;

    for (const item of pageItems) {
      items.push({
        id: item.id,
        title: item.title || "Untitled",
        updateTime: item.update_time || item.create_time || null,
        isArchived: Boolean(isArchived || item.is_archived),
      });
    }

    const total = Number(data?.total) || items.length;
    onProgress({ loaded: items.length, total });

    offset += pageSize;
    if (offset >= total) break;
    await sleepFn(fetcher ? fetcher.getCurrentDelayMs() : 500);
  }

  return items;
}
