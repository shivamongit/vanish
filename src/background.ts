import { loadState, matchesDomain, vanishDomain, incrementErased } from './lib/chrome';

// ─ On install: initialize defaults ─
chrome.runtime.onInstalled.addListener(async () => {
  const state = await loadState();
  // Seed an empty blocklist + defaults (loadState fills in if missing)
  await chrome.storage.local.set({ vanish_state: state });
});

// ─ Auto-vanish: listen to history visits; if domain is on blocklist, nuke it ─
chrome.history.onVisited.addListener(async (item) => {
  if (!item.url) return;
  try {
    const state = await loadState();
    if (!state.autoEnabled || state.autoBlocklist.length === 0) return;

    const host = new URL(item.url).hostname.replace(/^www\./, '').toLowerCase();
    const match = state.autoBlocklist.find(d => host === d || host.endsWith('.' + d));
    if (!match) return;

    // Delete this specific URL from history (instant)
    try { await chrome.history.deleteUrl({ url: item.url }); } catch {}

    // Also clear browsing data for this origin on a debounce (avoid thrashing)
    scheduleFullPurge(match);
  } catch (e) {
    console.warn('auto-vanish error', e);
  }
});

// Debounced bulk purges keyed by domain (5s) to batch rapid visits
const pending = new Map<string, number>();
function scheduleFullPurge(domain: string) {
  const existing = pending.get(domain);
  if (existing) clearTimeout(existing);
  const t = setTimeout(async () => {
    pending.delete(domain);
    try {
      const res = await vanishDomain(domain, 'all', {
        history: true,
        cookies: true,
        cache: false,
        localStorage: false,
        formData: true,
        downloads: false,
      });
      await incrementErased(res.historyDeleted);
    } catch (e) { console.warn('purge failed', e); }
  }, 5000);
  pending.set(domain, t as unknown as number);
}

// ─ Keyboard shortcut handler (future)
// chrome.commands.onCommand.addListener((command) => { ... });

// ─ Expose message API for popup if needed
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'ping') {
    sendResponse({ ok: true });
  }
  return true;
});
