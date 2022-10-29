<div align="center">

# 🌫️ Vanish

### Clear any site's traces from your browser — instantly.

[![Chrome MV3](https://img.shields.io/badge/Chrome-MV3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A privacy-first Chrome extension that nukes a site's **browsing history**, **cookies**, **cache**, **form data**, and **URL bar autocomplete** with a single click. Ships with an auto-vanish blocklist that scrubs listed domains in the background as you browse.

**100% local · No telemetry · No accounts · No network calls.**

</div>

---

## ✨ Features

| | |
|---|---|
| 🎯 **Quick Vanish** | One-click purge for your current tab's site |
| ⏱️ **Time Scopes** | `HOUR` · `24H` · `WEEK` · `MONTH` · `ALL TIME` |
| 🎛️ **Granular Control** | Toggle history, cookies, cache, localStorage, form data, downloads independently |
| ⌨️ **Manual Mode** | Type any domain to purge — no need to navigate there |
| 🤖 **Auto-Vanish Blocklist** | Background service worker erases listed domains as you browse |
| 📊 **Cumulative Counter** | Track total entries erased lifetime |
| 🎨 **Crafted UI** | Inter + JetBrains Mono, glass morphism, 380×580 popup |

## 🛠️ Tech Stack

- **[Vite 5](https://vitejs.dev)** with **[@crxjs/vite-plugin](https://crxjs.dev)** for MV3 HMR bundling
- **[React 18](https://react.dev)** + **[TypeScript 5](https://www.typescriptlang.org/)** strict mode
- **[Tailwind CSS](https://tailwindcss.com)** for styling
- **Chrome APIs**: `history`, `browsingData`, `tabs`, `storage`, `notifications`

## 🚀 Quick Start

```bash
npm install
npm run dev       # Hot-reload dev server
npm run build     # Production build → dist/
npm run zip       # Package dist/ into vanish.zip for Chrome Web Store upload
```

## 🧩 Load into Chrome

1. `npm run build`
2. Open `chrome://extensions`
3. Toggle **Developer mode** (top-right)
4. Click **Load unpacked**
5. Select the `vanish/dist/` folder

The extension icon will appear in your toolbar. Click it on any site.

## ⚙️ How It Works

### Quick Vanish (current tab)

1. Read the active tab's URL → extract domain
2. Count matches via `chrome.history.search({ text: domain })`
3. On click: `chrome.history.deleteUrl` per match + `chrome.browsingData.remove({ origins: [...] })` scoped to selected data types and time range

### Auto-Vanish (background service worker)

1. Listen to `chrome.history.onVisited`
2. If the visited host matches the blocklist (exact or `*.domain.tld` suffix), immediately `deleteUrl` that visit
3. Debounced 5s bulk purge of cookies + form data for the matched origin (avoids thrashing on rapid navigation)

### URL Bar Remembrance

Chrome's URL bar autocomplete is backed by the history database. Deleting history entries + form data removes those suggestions automatically — no extra API needed.

## 🔐 Permissions

| Permission | Purpose |
|---|---|
| `history` | Read & delete history entries |
| `browsingData` | Clear cookies, cache, localStorage, form data by origin |
| `tabs` | Read active tab URL |
| `storage` | Persist blocklist + preferences locally |
| `notifications` | (reserved) |
| `host_permissions: <all_urls>` | Act on any domain |

## 🛡️ Privacy

Vanish runs **100% locally**. No analytics. No accounts. No remote logging. All state — blocklist, preferences, lifetime counter — lives in `chrome.storage.local`.

The only outbound network call is to `google.com/s2/favicons` for the site thumbnails shown in the popup. You can disable that in source if you want zero outbound traffic.

See [`store-assets/PRIVACY-POLICY.md`](store-assets/PRIVACY-POLICY.md) for the full Chrome Web Store privacy disclosure.

## 📁 Project Structure

```
vanish/
├── manifest.json          # MV3 manifest
├── src/
│   ├── Popup.tsx          # 380×580 popup UI
│   ├── background.ts      # Auto-vanish service worker
│   ├── lib/chrome.ts      # Chrome API wrappers + storage
│   ├── main.tsx           # React mount
│   └── index.css          # Tailwind + glass morphism
├── public/icons/          # 16/32/48/128 icons
└── store-assets/          # Web Store listing copy + screenshots
```

## 🗺️ Roadmap

- [ ] Keyboard shortcut to vanish current tab (`chrome.commands`)
- [ ] Per-domain whitelist for cookies (preserve session, nuke history)
- [ ] Sync blocklist via `chrome.storage.sync`
- [ ] Firefox port (browser polyfill)

## 📜 License

MIT — see [LICENSE](LICENSE).

