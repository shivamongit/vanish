#!/usr/bin/env bash
# Mounts raw popup screenshots onto 1280x800 branded canvases.
# Usage: bash store-assets/mount-screenshots.sh

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAW_DIR="$SCRIPT_DIR/screenshots/raw"
OUT_DIR="$SCRIPT_DIR/screenshots"

mkdir -p "$RAW_DIR" "$OUT_DIR"

if ! ls "$RAW_DIR"/*.png >/dev/null 2>&1; then
  echo "No raw screenshots found in $RAW_DIR"
  echo "Drop your popup PNGs (any size, drop shadow OK) there and re-run."
  exit 1
fi

# Use sips to composite — requires macOS
# Create a branded 1280x800 background
BG_SVG=$(mktemp -t bg).svg
cat > "$BG_SVG" <<'SVG'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" width="1280" height="800">
  <defs>
    <radialGradient id="bg" cx="50%" cy="50%" r="70%">
      <stop offset="0%" stop-color="#1a1530"/>
      <stop offset="100%" stop-color="#08080b"/>
    </radialGradient>
  </defs>
  <rect width="1280" height="800" fill="url(#bg)"/>
  <g opacity="0.04" stroke="#ffffff" stroke-width="0.5">
    <line x1="0" y1="200" x2="1280" y2="200"/>
    <line x1="0" y1="400" x2="1280" y2="400"/>
    <line x1="0" y1="600" x2="1280" y2="600"/>
    <line x1="320" y1="0" x2="320" y2="800"/>
    <line x1="640" y1="0" x2="640" y2="800"/>
    <line x1="960" y1="0" x2="960" y2="800"/>
  </g>
</svg>
SVG

BG_PNG=$(mktemp -t bg).png
sips -s format png "$BG_SVG" --out "$BG_PNG" -Z 1280 >/dev/null 2>&1

echo "Generated base canvas."
echo ""
echo "Now manually open each raw screenshot in Preview, copy it, paste over $BG_PNG"
echo "and save as $OUT_DIR/NN-name.png at 1280x800."
echo ""
echo "OR install imagemagick for full automation:"
echo "  brew install imagemagick"
echo "  magick '$BG_PNG' '$RAW_DIR/01-hero.png' -gravity center -geometry +0+0 -composite '$OUT_DIR/01-hero.png'"
echo ""
echo "Base canvas saved to: $BG_PNG"
echo "Copy it to $OUT_DIR/template.png if you want to reuse."
cp "$BG_PNG" "$OUT_DIR/template.png"
echo "✓ Template ready at $OUT_DIR/template.png"
