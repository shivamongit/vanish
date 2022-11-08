# Chrome Web Store Publishing Checklist

Complete these steps in order. Total time ≈ 30-60 minutes active work, then 1-3 days for Google's review.

---

## Step 1 — Create a developer account ($5 one-time)

1. Go to https://chrome.google.com/webstore/devconsole/
2. Sign in with the Google account you want to own this extension
3. Pay the **$5 USD one-time registration fee** (required for all publishers, worldwide)
4. Fill in the developer profile (name, email, optional website)
5. Verify the email

> The $5 covers your entire developer account, not per-extension.

---

## Step 2 — Host the privacy policy publicly

Chrome Web Store requires a publicly accessible URL.

**Easy options:**
- **GitHub Gist** — paste `store-assets/PRIVACY-POLICY.md` into https://gist.github.com → get the raw URL
- **GitHub Pages** — push the repo and enable Pages under Settings → the file will be at `https://username.github.io/vanish/PRIVACY-POLICY.md`
- **Notion public page** — quick, looks clean

Before hosting:
- [ ] Replace `[DATE]` with today's date in `store-assets/PRIVACY-POLICY.md`
- [ ] Replace `[YOUR_EMAIL]` with your contact email
- [ ] Replace `[YOUR_REPO_URL]` with your GitHub (or delete the section if not open-sourcing)

---

## Step 3 — Capture screenshots (required: at least 1, max 5)

**Specs**: 1280×800 or 640×400 PNG/JPG, no alpha channel.

1. Build + install the unpacked extension: `npm run build` → load `dist/`
2. Open a Chrome window at 1280 width (resize precisely)
3. Visit `youtube.com` (or any site with history)
4. Click the Vanish icon → popup opens
5. **macOS screenshot**: `Cmd+Shift+4` then Space, hover the popup, click — saves to Desktop

Recommended 5 shots:
- [ ] 01-hero — popup on Current tab with count visible
- [ ] 02-scopes — different time scope highlighted
- [ ] 03-data-types — data type checkboxes
- [ ] 04-auto — Auto tab with a blocklist of 3 sites
- [ ] 05-success — the vanish-burst animation + "Erased N entries" bar

Save them as `store-assets/screenshots/01-hero.png`, etc.

> Trick: Chrome popup screenshots include a shadow. You can crop in Preview or leave as-is — Web Store handles it.

---

## Step 4 — Create the small promotional tile (optional but improves visibility)

**Spec**: 440×280 PNG, no alpha.

Use Figma/Canva/Photoshop. Suggested composition:
- Dark gradient background (#08080b → #1a1625)
- Violet orb icon (use `public/icons/icon128.png` scaled up) on left
- "VANISH" wordmark + "Clean site traces in one click." on right
- Save as `store-assets/promo-tile-440x280.png`

---

## Step 5 — Submit the extension

1. Go to https://chrome.google.com/webstore/devconsole/
2. Click **Add new item**
3. Upload `vanish-v1.0.0.zip` (in project root)
4. Wait for it to process (~30 seconds)
5. Fill in the fields using `store-assets/LISTING.md`:
   - **Name** → "Vanish — Clear Site Traces"
   - **Summary** → short description
   - **Description** → detailed description (supports basic markdown-ish formatting)
   - **Category** → Productivity
   - **Language** → English
6. Upload **screenshots** (at least 1)
7. Upload **small promo tile** (optional)
8. Fill the **Privacy** tab:
   - Single Purpose: "Erases browsing traces for specified websites"
   - Permissions justification (copy from below)
   - Privacy Policy URL (the one you hosted in Step 2)
   - Data Usage disclosure: **"This extension does not collect user data."** (tick the boxes that match)
9. **Pricing & distribution**: free, all regions (or select specific countries)
10. Click **Submit for review**

---

## Step 6 — Permission justifications (copy-paste)

Paste these in the dev console when asked:

**Single purpose description**:
> Vanish's single purpose is to let users surgically remove all browsing traces (history, cookies, cache, form data, and autocomplete remembrance) for a specific website they choose.

**`history` permission justification**:
> To enumerate and delete history entries matching the target domain so that the site no longer appears in the user's browsing history or URL bar autocomplete suggestions.

**`browsingData` permission justification**:
> To clear cookies, cache, localStorage, IndexedDB, Service Workers, and form data for the target site's origin, using Chrome's `browsingData.remove({origins})` API.

**`tabs` permission justification**:
> To read the URL of the currently active tab so the popup can auto-populate the target domain and show a live count of history entries for that site.

**`storage` permission justification**:
> To persist the user's auto-vanish blocklist, UI preferences (default time scope and data types), and cumulative erased-entries counter across browser sessions.

**`host_permissions: <all_urls>` justification**:
> Required because the user may choose to clear data for any site they visit. Vanish does not inject content scripts or read page content — it only uses hosts to scope the `browsingData.remove` call to the correct origins.

---

## Step 7 — Wait for review

- Typical review time: **1-3 business days** for new extensions
- You'll receive an email when approved or if changes are requested
- Common rejection reasons:
  - Missing or inaccessible privacy policy
  - Permissions not justified or too broad
  - Screenshots don't show actual extension UI
  - Description promises features not implemented

---

## Step 8 — After approval

1. Extension appears in Chrome Web Store at your item URL
2. Share the link! Update the README with the install URL
3. For updates: bump `version` in `manifest.json`, rebuild, zip, re-upload in the dashboard

---

## Quick reference — current assets

| Asset | Status | Location |
|-------|--------|----------|
| Production ZIP | ✅ Ready | `vanish-v1.0.0.zip` (82 KB) |
| Manifest | ✅ Ready | `dist/manifest.json` |
| Listing copy | ✅ Ready | `store-assets/LISTING.md` |
| Privacy policy | ⚠ Needs dates + email | `store-assets/PRIVACY-POLICY.md` |
| Screenshots | ❌ Need to capture | `store-assets/screenshots/` |
| Promo tile | ❌ Optional | `store-assets/promo-tile-440x280.png` |
| Dev account | ❌ You need to register | https://chrome.google.com/webstore/devconsole/ |
