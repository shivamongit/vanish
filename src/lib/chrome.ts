// ── Chrome API wrappers for Vanish ──────────────────────────

export interface DataKinds {
  history: boolean;
  cookies: boolean;
  cache: boolean;
  localStorage: boolean;
  formData: boolean;
  downloads: boolean;
}

export type TimeScope = 'hour' | 'day' | 'week' | 'month' | 'all';

export function scopeToMs(scope: TimeScope): number {
  const now = Date.now();
  switch (scope) {
    case 'hour': return now - 60 * 60 * 1000;
    case 'day': return now - 24 * 60 * 60 * 1000;
    case 'week': return now - 7 * 24 * 60 * 60 * 1000;
    case 'month': return now - 30 * 24 * 60 * 60 * 1000;
    case 'all': return 0;
  }
}

// Extract a clean domain from a URL (no www, no path)
export function extractDomain(url: string): string {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return url.replace(/^www\./, '').split('/')[0];
  }
}

// Get current active tab
export async function getCurrentTab(): Promise<chrome.tabs.Tab | undefined> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab;
  } catch {
    return undefined;
  }
}

// Count how many history entries exist for a domain (within time window)
export async function countHistoryForDomain(domain: string, since: number): Promise<number> {
  try {
    const items = await chrome.history.search({
      text: domain,
      startTime: since,
      endTime: Date.now(),
      maxResults: 10000,
    });
    // Strict filter — search() does fuzzy matching, so narrow to domain
    return items.filter(h => h.url && matchesDomain(h.url, domain)).length;
  } catch {
    return 0;
  }
}

export function matchesDomain(url: string, domain: string): boolean {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '').toLowerCase();
    const d = domain.toLowerCase().replace(/^www\./, '');
    return host === d || host.endsWith('.' + d);
  } catch { return false; }
}

// Delete all history entries for a domain
export async function deleteDomainHistory(domain: string, since: number): Promise<number> {
  try {
    const items = await chrome.history.search({
      text: domain,
      startTime: since,
      endTime: Date.now(),
      maxResults: 10000,
    });
    const matches = items.filter(h => h.url && matchesDomain(h.url, domain));
    await Promise.all(matches.map(h => chrome.history.deleteUrl({ url: h.url! })));
    return matches.length;
  } catch (e) {
    console.error('deleteDomainHistory failed', e);
    return 0;
  }
}

// Construct origin variants for browsingData API (http + https + wildcards)
export function originsForDomain(domain: string): string[] {
  const d = domain.replace(/^www\./, '');
  return [
    `https://${d}`,
    `http://${d}`,
    `https://www.${d}`,
    `http://www.${d}`,
  ];
}

// Clear browsing data for a domain (cookies, cache, localStorage etc.)
export async function clearBrowsingData(domain: string, since: number, kinds: DataKinds): Promise<void> {
  const origins = originsForDomain(domain);
  const removalOptions: chrome.browsingData.RemovalOptions = {
    since,
    origins,
  };

  const dataTypes: chrome.browsingData.DataTypeSet = {};
  if (kinds.cookies) dataTypes.cookies = true;
  if (kinds.cache) dataTypes.cacheStorage = true;
  if (kinds.localStorage) {
    dataTypes.localStorage = true;
    dataTypes.indexedDB = true;
    dataTypes.serviceWorkers = true;
  }
  if (kinds.downloads) dataTypes.downloads = true;

  if (Object.keys(dataTypes).length > 0) {
    await chrome.browsingData.remove(removalOptions, dataTypes);
  }

  // formData does NOT support origins filter — needs separate call with time scope only.
  if (kinds.formData) {
    await chrome.browsingData.remove({ since }, { formData: true });
  }
}

// Full vanish: history + browsing data
export interface VanishResult {
  historyDeleted: number;
  dataCleared: boolean;
}

export async function vanishDomain(domain: string, scope: TimeScope, kinds: DataKinds): Promise<VanishResult> {
  const since = scopeToMs(scope);
  let historyDeleted = 0;
  if (kinds.history) {
    historyDeleted = await deleteDomainHistory(domain, since);
  }
  const dataToClear = kinds.cookies || kinds.cache || kinds.localStorage || kinds.formData || kinds.downloads;
  if (dataToClear) {
    try { await clearBrowsingData(domain, since, kinds); } catch (e) { console.error('clear data failed', e); }
  }
  return { historyDeleted, dataCleared: dataToClear };
}

// ── Storage (blocklist) ─────────────────────────────────────
const STORE_KEY = 'vanish_state';

export interface VanishState {
  autoBlocklist: string[];
  autoEnabled: boolean;
  totalErased: number;
  defaultKinds: DataKinds;
  defaultScope: TimeScope;
}

export const defaultState: VanishState = {
  autoBlocklist: [],
  autoEnabled: true,
  totalErased: 0,
  defaultKinds: {
    history: true,
    cookies: false,
    cache: false,
    localStorage: false,
    formData: true,
    downloads: false,
  },
  defaultScope: 'all',
};

export async function loadState(): Promise<VanishState> {
  try {
    const r = await chrome.storage.local.get(STORE_KEY);
    const s = r[STORE_KEY] as VanishState | undefined;
    return { ...defaultState, ...s, defaultKinds: { ...defaultState.defaultKinds, ...s?.defaultKinds } };
  } catch {
    return defaultState;
  }
}

export async function saveState(state: Partial<VanishState>): Promise<void> {
  const current = await loadState();
  const next = { ...current, ...state };
  await chrome.storage.local.set({ [STORE_KEY]: next });
}

export async function addToBlocklist(domain: string): Promise<void> {
  const s = await loadState();
  const d = domain.replace(/^www\./, '').toLowerCase();
  if (!s.autoBlocklist.includes(d)) {
    s.autoBlocklist.push(d);
    await saveState({ autoBlocklist: s.autoBlocklist });
  }
}

export async function removeFromBlocklist(domain: string): Promise<void> {
  const s = await loadState();
  const next = s.autoBlocklist.filter(d => d !== domain.toLowerCase());
  await saveState({ autoBlocklist: next });
}

export async function incrementErased(n: number): Promise<void> {
  const s = await loadState();
  await saveState({ totalErased: s.totalErased + n });
}

// Get favicon URL for a domain using Chrome's favicon API fallback
export function faviconUrl(domain: string, size = 32): string {
  // Google's public favicon service
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=${size}`;
}

// ── Popular sites & autocomplete ─────────────────────────────
export interface DomainStat {
  domain: string;
  visitCount: number;
  lastVisit: number;
  title?: string;
}

// Aggregate history into per-domain stats, sorted by total visit count desc.
// `since` is epoch ms (0 = all time).
export async function getTopDomains(limit = 12, since = 0): Promise<DomainStat[]> {
  try {
    const items = await chrome.history.search({
      text: '',
      startTime: since,
      endTime: Date.now(),
      maxResults: 10000,
    });

    const byDomain = new Map<string, DomainStat>();
    for (const h of items) {
      if (!h.url) continue;
      let host: string;
      try {
        host = new URL(h.url).hostname.replace(/^www\./, '').toLowerCase();
      } catch { continue; }
      if (!host || host === 'localhost' || host.startsWith('chrome') || host.includes('newtab')) continue;

      const existing = byDomain.get(host);
      const visits = h.visitCount || 1;
      const last = h.lastVisitTime || 0;
      if (existing) {
        existing.visitCount += visits;
        if (last > existing.lastVisit) {
          existing.lastVisit = last;
          existing.title = h.title || existing.title;
        }
      } else {
        byDomain.set(host, {
          domain: host,
          visitCount: visits,
          lastVisit: last,
          title: h.title || undefined,
        });
      }
    }

    return Array.from(byDomain.values())
      .sort((a, b) => b.visitCount - a.visitCount)
      .slice(0, limit);
  } catch (e) {
    console.error('getTopDomains failed', e);
    return [];
  }
}

// Search history for URLs matching query, return unique domains.
// Fuzzy matching via chrome.history.search, then narrowed to domains containing the query.
export async function searchDomains(query: string, limit = 10): Promise<DomainStat[]> {
  const q = query.trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, '');
  if (!q) return [];
  try {
    const items = await chrome.history.search({
      text: q,
      startTime: 0,
      endTime: Date.now(),
      maxResults: 2000,
    });

    const byDomain = new Map<string, DomainStat>();
    for (const h of items) {
      if (!h.url) continue;
      let host: string;
      try {
        host = new URL(h.url).hostname.replace(/^www\./, '').toLowerCase();
      } catch { continue; }
      if (!host.includes(q)) continue;

      const existing = byDomain.get(host);
      const visits = h.visitCount || 1;
      const last = h.lastVisitTime || 0;
      if (existing) {
        existing.visitCount += visits;
        if (last > existing.lastVisit) existing.lastVisit = last;
      } else {
        byDomain.set(host, {
          domain: host,
          visitCount: visits,
          lastVisit: last,
          title: h.title || undefined,
        });
      }
    }

    return Array.from(byDomain.values())
      .sort((a, b) => {
        // Prioritize exact prefix matches, then visit count
        const aStarts = a.domain.startsWith(q);
        const bStarts = b.domain.startsWith(q);
        if (aStarts !== bStarts) return aStarts ? -1 : 1;
        return b.visitCount - a.visitCount;
      })
      .slice(0, limit);
  } catch (e) {
    console.error('searchDomains failed', e);
    return [];
  }
}
