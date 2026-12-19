# PureURL Privacy Policy

**Effective date:** 2026-12-19

PureURL is an open-source browser extension that removes tracking parameters
from URLs. This policy explains what the extension processes.

## Data collection

PureURL does not collect, sell, or share browsing history, URLs, page content,
cookies, credentials, or personal information. The extension has no developer
server and does not use analytics, advertising, or user accounts.

## Local storage

Settings, custom rules, allowlists, and downloaded rule metadata are stored in
the browser's local extension storage. This data remains on the user's device
unless the user exports or otherwise moves it.

## Network requests

When automatic rule updates are enabled, PureURL requests the ClearURLs rule
file and its SHA-256 checksum from `rules2.clearurls.xyz`. These requests do
not include the current page URL, browsing history, settings, cookies, or
authentication credentials. The downloaded file is validated before it is
used.

## Page access

PureURL processes HTTP(S) URL query parameters to remove configured tracking
parameters. It does not read page text, form input, passwords, or other page
content. A short function may run in the current page after a user-triggered
copy action or top-level navigation cleanup to update the URL or show a
status message.

## User control and contact

Users can disable the extension, disable automatic rule updates, edit rules,
and remove local settings at any time through the extension settings or the
browser's extension manager.

For privacy questions, open an issue in the project repository:
<https://github.com/tianguzhe/pure-url/issues>

## Changes

Material changes to this policy will be published with an updated effective
date in this file.
