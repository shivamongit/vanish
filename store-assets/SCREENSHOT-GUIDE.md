# Screenshot Capture Guide

Chrome Web Store requires **1280×800** or **640×400** PNG screenshots. The popup itself is 380×500, so we'll compose it onto a branded background or take contextual screenshots.

## Option A — Raw popup (quickest, 1 min per shot)

1. Load the extension (`chrome://extensions` → Load unpacked → pick `dist/`)
2. Visit a real site (e.g., `https://youtube.com`, `https://reddit.com`)
3. Click the Vanish toolbar icon — popup opens
4. **macOS**: Press `Cmd+Shift+4` then press **Space** → click the popup → saves to Desktop
5. Result: a ~420×540 PNG with a drop shadow

**Problem**: these are smaller than 640×400 required. You need to upscale or mount.

### Quick mount using `sips` (automated)

Drop your popup shots into `store-assets/screenshots/raw/`, then run:

```bash
cd /Users/shivam/m/vanish
bash store-assets/mount-screenshots.sh
```

It composites each raw PNG onto a 1280×800 branded canvas.

## Option B — Contextual screenshot (recommended, 3 min per shot)

Shows the popup in the context of a real Chrome window. More realistic and persuasive.

1. Resize Chrome window to exactly **1280×800**:
   ```bash
   # In an AppleScript (paste into Script Editor):
   tell application "Google Chrome"
     set bounds of front window to {0, 0, 1280, 800}
   end tell
   ```
2. Visit the target page
3. Click the Vanish icon (popup appears)
4. Press `Cmd+Shift+3` — captures whole screen, crop to 1280×800 in Preview

## Recommended 5 shots

| # | Title | Setup |
|---|-------|-------|
| 1 | Hero | Current tab, youtube.com, count showing ~247 |
| 2 | Time scopes | Switch to 24H scope highlighted |
| 3 | Data types | Check all 6 data kind boxes |
| 4 | Auto tab | Add 3 sites to the blocklist |
| 5 | Success | Click VANISH, catch the "Erased 247 entries" success bar |

## Suggested filenames

Save as PNG in `store-assets/screenshots/`:

- `01-hero.png`
- `02-time-scopes.png`
- `03-data-types.png`
- `04-auto-blocklist.png`
- `05-success.png`
