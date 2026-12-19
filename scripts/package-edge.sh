#!/usr/bin/env bash
set -euo pipefail

root_dir="$(cd "$(dirname "$0")/.." && pwd)"
output_dir="$root_dir/dist"
version="$(node -p "require('$root_dir/manifest.json').version")"
output_file="$output_dir/pure-url-edge-v${version}.zip"

mkdir -p "$output_dir"
rm -f "$output_file"

cd "$root_dir"
zip -q -r "$output_file" \
  manifest.json background.js clearurls.js rules.js \
  popup.html popup.js options.html options.js \
  icons

printf 'Created %s\n' "$output_file"
