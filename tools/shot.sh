#!/bin/sh
# headless review stills, no window:  sh tools/shot.sh NAME "cam1;cam2;..." ["extra=query&only=desk"] [wait seconds]
# cam = px,py,pz,tx,ty,tz,fov   ->  $SHOTS/NAME.jpg (2-column sheet) + NAME.txt (errors, draw calls, load times)
NAME="$1"; CAMS="$2"; EXTRA="$3"; WAIT="${4:-3}"
cd "$(dirname "$0")/.."
OUT="${SHOTS:-$PWD/_shots}"; mkdir -p "$OUT"; rm -f "$OUT/$NAME.jpg" "$OUT/$NAME.txt"
PROF=$(mktemp -d)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --use-angle=metal --enable-gpu --ignore-gpu-blocklist \
  --window-size="${W:-1440},${H:-900}" --hide-scrollbars --mute-audio --no-first-run --no-default-browser-check \
  --disable-background-timer-throttling --disable-renderer-backgrounding --user-data-dir="$PROF" \
  "http://localhost:4329/?noraf=1&shot=$NAME&wait=$WAIT&cams=$CAMS${EXTRA:+&$EXTRA}" >/dev/null 2>&1 &
CHR=$!
i=0
while [ ! -f "$OUT/$NAME.txt" ]; do i=$((i + 1)); [ "$i" -gt 180 ] && { echo "timed out"; break; }; sleep 0.5; done
kill "$CHR" 2>/dev/null; wait "$CHR" 2>/dev/null; rm -rf "$PROF"
cat "$OUT/$NAME.txt" 2>/dev/null; echo
