# Vanish — Privacy Policy

**Effective Date: [DATE]**
**Last Updated: [DATE]**

## What Vanish collects

**Nothing.** Vanish does not collect, transmit, store remotely, or share any user data.

## What Vanish stores locally

The extension uses Chrome's `storage.local` API to persist the following on your device only:

- **Auto-vanish blocklist** — the domains you add for automatic cleanup
- **Preferences** — your default time scope and selected data types
- **Counter** — total number of history entries erased (for stats display)

This data never leaves your device. It is not synced to any server, account, or cloud.

## Permissions and why we need them

| Permission | Reason |
|------------|--------|
| `history` | To read and delete browsing history entries for the target domain |
| `browsingData` | To clear cookies, cache, localStorage, form data, and downloads |
| `tabs` | To read the URL of your currently active tab |
| `storage` | To persist your blocklist and preferences locally |
| `notifications` | Reserved for future use (not currently active) |
| `host_permissions: <all_urls>` | Required to operate on any domain you target |

Vanish does **not** inject content scripts into web pages. It does **not** read page content, form values, or keystrokes.

## Third-party services

The popup displays favicons (small site icons) by requesting them from Google's public favicon service (`https://www.google.com/s2/favicons`). This request is made only when the popup is open. No identifying information is sent beyond the domain name whose icon is being fetched.

If you do not wish to use this service, you can disconnect from the internet and the extension's core functionality (history deletion) will still work.

## Data deletion

Since no data is collected, there is nothing for us to delete. To remove all local state, uninstall the extension from `chrome://extensions`. All local storage is cleared automatically on uninstall.

## Changes to this policy

If the privacy policy changes, we will update this document and bump the version number in the extension manifest. Significant changes will be announced in the Chrome Web Store release notes.

## Contact

For questions or concerns, open an issue on the project repository or contact [YOUR_EMAIL].

## Open source

The full source code is available at [YOUR_REPO_URL]. You can audit exactly what the extension does.
