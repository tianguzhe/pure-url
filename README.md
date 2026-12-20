<div align="center">

<img src="icons/icon128.png" width="88" height="88" alt="PureURL icon">

# PureURL

**Share links, not trackers.**

PureURL strips tracking parameters from your URLs in Microsoft Edge and Chromium browsers,<br>
while keeping the parameters a website actually needs.

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-0f766e?style=flat-square)](manifest.json)
[![Version](https://img.shields.io/badge/version-1.1.0-0f766e?style=flat-square)](manifest.json)
[![Tests](https://img.shields.io/badge/tests-13%20passing-10b981?style=flat-square)](tests/)
[![MIT License](https://img.shields.io/badge/license-MIT-334155?style=flat-square)](LICENSE)

<br>

<a href="https://microsoftedge.microsoft.com/addons/detail/hccbkgnfmnjbkonppmdhbpgnnecoldmi"><img src="assets/install-edge-button.svg" width="240" alt="Get PureURL from Microsoft Edge Add-ons"></a>

<sub>Free · No account · No data collection · <a href="#load-from-source">Load from source</a></sub>

<br><br>

[Features](#features) · [Supported sites](#supported-sites) · [How it works](#how-it-works) · [Privacy](#privacy) · [Development](#development)

</div>

<br>

## Features

<table>
  <tr>
    <td width="33%" valign="top">
      <h4>⚡ Clean before load</h4>
      Known trackers are removed from top-level requests before the page is fetched.
    </td>
    <td width="33%" valign="top">
      <h4>🧭 SPA-aware</h4>
      History API navigations are cleaned in place, without a reload or an extra history entry.
    </td>
    <td width="33%" valign="top">
      <h4>📋 Copy clean links</h4>
      Copy a clean page or link URL from the popup or the right-click context menu.
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top">
      <h4>🎛️ Your rules</h4>
      Inspect parameters, add custom rules, allowlist sites, test URLs, and import or export settings as JSON.
    </td>
    <td width="33%" valign="top">
      <h4>🔄 ClearURLs sync</h4>
      Optional daily sync with the official ClearURLs rules, verified with SHA-256 before use.
    </td>
    <td width="33%" valign="top">
      <h4>🔒 Local only</h4>
      Settings stay in browser storage. Page content, cookies, and credentials are never read.
    </td>
  </tr>
</table>

Toggle cleaning at any time with a keyboard shortcut. The toolbar badge shows **OFF** while cleaning is paused.

## Supported sites

Site-aware presets remove only the parameters that track you, and keep the ones that matter, such as a YouTube timestamp or an Amazon product variant.

| Category | Presets |
| :-- | :-- |
| **All sites** | `utm_*`, `fbclid`, `gclid`, `msclkid`, `yclid`, `mc_cid`, and other ad attribution parameters |
| **Search** | Google, Bing, Baidu |
| **Video & social** | YouTube, Bilibili, X / Twitter |
| **Shopping** | Amazon, Taobao / Tmall, JD |
| **Community** | Zhihu, Xiaohongshu |

Need another site? Add a custom rule in the options page, or [suggest a preset](https://github.com/tianguzhe/pure-url/issues).

## How it works

1. **Network rules.** `declarativeNetRequest` removes known tracking parameters before a top-level page request is sent.
2. **Navigation handling.** Top-level and History API navigations are caught without refreshing the page or adding a history entry.
3. **Scoped scripting.** A short page function runs only for a matching top-level navigation or a user-triggered context-menu copy.
4. **Local storage.** Settings, custom rules, allowlists, and rule metadata stay in local extension storage.

<details>
<summary><strong>ClearURLs rule synchronization</strong></summary>

<br>

When automatic updates are enabled, PureURL checks the official ClearURLs rule source on first setup and once per day. These requests never include the current page URL, your configuration, or cookies.

Every downloaded file is checked with SHA-256 before it is applied. If download, validation, parsing, or installation fails, the last working rules stay active. Importing a ClearURLs file replaces the synced rules and pauses automatic updates until you turn them back on.

</details>

<details>
<summary><strong>Behavior and limitations</strong></summary>

<br>

- Only HTTP and HTTPS pages are processed.
- Domain rules include subdomains.
- Path matching is case-sensitive.
- The encoding and order of other query parameters, and URL fragments, are preserved where possible.
- Sites that require signed or special parameters can be added to the allowlist.
- Browser network transforms may serialize a valueless parameter such as `&flag` as `&flag=`.

</details>

## Install

### Microsoft Edge Add-ons

[Open PureURL in Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/hccbkgnfmnjbkonppmdhbpgnnecoldmi) and select **Get**.

### Load from source

1. Clone this repository.
2. Open `edge://extensions/` or `chrome://extensions/`.
3. Turn on **Developer mode**.
4. Select **Load unpacked** and choose the repository directory.

There is no build step. PureURL targets Chromium browsers with Manifest V3 support and requires Chrome 106 or later.

## Privacy

PureURL does not collect, sell, or share browsing history, URLs, page content, cookies, credentials, or personal information. Configuration is stored locally in your browser, and automatic rule updates contact only the official ClearURLs source.

See the [privacy policy](PRIVACY.md), [permission rationale](EDGE_STORE_CHECKLIST.md), and [security policy](SECURITY.md).

## Development

Node.js 20 or later is required for the test suite.

```bash
# Run tests
node --test tests/*.test.js

# Build the Edge upload package → dist/pure-url-edge-v1.1.0.zip
./scripts/package-edge.sh
```

## Contributing

Bug reports, rule suggestions, and pull requests are welcome. Please [open an issue](https://github.com/tianguzhe/pure-url/issues) before making a large behavioral change.

## License

Released under the [MIT License](LICENSE).
