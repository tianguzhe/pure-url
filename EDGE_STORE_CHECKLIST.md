# Microsoft Edge Add-ons Submission Checklist

## Permission justification

| Permission | Purpose |
| --- | --- |
| `declarativeNetRequest` | Installs and updates dynamic URL-cleaning rules that remove known tracking parameters before a network request is sent. |
| `storage` | Stores the user's toggle, custom rules, allowlist, and ClearURLs rule status. Data stays in browser-local storage. |
| `alarms` | Checks the official ClearURLs rule files once per day. No scheduled request is made when automatic updates are disabled. |
| `tabs` | Reads the current tab URL and updates that tab after the user selects “Clean current page.” |
| `webNavigation` | Observes top-level HTTP(S) navigations and History API navigations to clean additional `utm_*` parameters. |
| `contextMenus` | Adds “Copy cleaned link” and “Copy cleaned page URL” context-menu items. |
| `scripting` | Injects a short function into the current page only after a context-menu copy action or a top-level navigation cleanup. There is no persistent content script. |
| `http://*/*`, `https://*/*` | Supports any HTTP(S) website selected by the user. The extension processes URL query parameters and does not read page content. |

## Data and privacy disclosure

- The extension does not collect, sell, or share browsing history, URLs, cookies, page content, or personal information.
- Configuration and rules are stored in `chrome.storage.local` and are not uploaded to a developer server.
- Automatic rule updates request only the official ClearURLs sources at `https://rules2.clearurls.xyz/`. These requests do not include browsing URLs, configuration, or cookies.
- The Edge Partner Center requires a publicly accessible privacy-policy URL. Enter the actual URL for `PRIVACY.md` before publishing. A local path or placeholder URL cannot be used.

## Pre-submission checks

1. Run `node --test tests/*.test.js` and confirm that all regression tests pass.
2. Run `./scripts/package-edge.sh` to create the upload package.
3. Upload the generated ZIP in the Edge Add-ons developer portal. Use version `1.1.0`.
4. Explain in the store listing that the extension needs to read and modify URL parameters on HTTP(S) pages. Use the permission purposes and data disclosure above.
5. Provide the privacy-policy URL, support email, store logo, and at least one feature screenshot.

## Store assets

- Privacy policy source: `PRIVACY.md`
- Store logo: `store/logo-300.png` with exact dimensions of 300 × 300 pixels
- Feature screenshot: `store/screenshot-1280x800.png` with exact dimensions of 1280 × 800 pixels
