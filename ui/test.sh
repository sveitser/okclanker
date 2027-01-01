#!/usr/bin/env bash
# Tests the site in out/ in a browser: first the bugs found before, then random clicks from several pages.
#   ui/test.sh [seconds of random clicks, 30]   everything
#   ui/test.sh fixed                            only what is the same every time: page weight and the bugs found before
#   ui/test.sh random [seconds]                 only what is different every time
# Needs Node, Python and Chrome or Chromium (or its path in CHROME), and uses Firefox (FIREFOX) where there is one. A failure is cut down to the fewest steps
# that still show it; put those in found.json, so that it stays fixed.
set -uo pipefail
cd "$(dirname "$0")"
part=all
case ${1:-} in fixed | random) part=$1; shift ;; esac
seconds=${1:-30}
port=${PORT:-8199}
url=http://127.0.0.1:$port
[ -f ../out/index.html ] || { echo "Run 'blood run' first."; exit 1; }
[ -d node_modules ] || npm ci --silent || exit 1
rm -rf failed && mkdir failed
(exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null && { echo "Port $port is taken, set PORT to another."; exit 1; }
python3 -m http.server "$port" --bind 127.0.0.1 --directory ../out >/dev/null 2>&1 &
server=$!
trap 'kill $server; rm -rf "${wide:-}"' EXIT
for _ in {1..50}; do (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null && break; sleep 0.1; done

options=(--headless --no-screenshots --width 1280 --height 900)
[ "$(id -u)" = 0 ] && options+=(--no-sandbox)
bombadil=node_modules/.bin/bombadil

# run NAME SECONDS PATH SPEC
run() {
  "$bombadil" browser test "${options[@]}" --time-limit "$2s" --output-path "failed/$1" "$url$3" "$4" >"failed/$1.log" 2>&1
  local code=$?
  if [ $code = 0 ]; then
    echo "ok: $1, $(grep -cE '^[0-9]{2}:[0-9]{2}\.' "failed/$1.log") steps"
    rm "failed/$1" "failed/$1.log"
  else
    echo "FAILED: $1"
  fi
  return $code
}

if [ $part != random ]; then
# What has to arrive before a page shows, packed as it is sent. There is room for more data, not for another font or a second chart.
light() { local kb=$(($(gzip -c "$1" | wc -c) / 1000)); [ "$kb" -le "$2" ] || { echo "FAILED: $1 is $kb kB, at most $2"; exit 1; }; }
light ../out/index.html 130; light ../out/compare/index.html 130; light ../out/devices/rtx-3090/index.html 80; light ../out/style.css 20
for look in ../out/looks/*.css; do light "$look" 70; done
for icon in $(grep -oE '<link rel="(apple-touch-)?icon" href="[^"]+' ../out/index.html | sed 's/.*"//'); do [ -s "../out$icon" ] || { echo "FAILED: $icon is missing"; exit 1; }; done

# Text is in the font of the device, and some are wide: once more with one of those, where fontconfig has it.
wide=$(mktemp -d)
cat >"$wide/fonts.conf" <<'END'
<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><include ignore_missing="yes">/etc/fonts/fonts.conf</include>
<match target="pattern"><edit name="family" mode="prepend" binding="strong"><string>DejaVu Sans</string></edit></match></fontconfig>
END
FONTCONFIG_FILE=$wide/fonts.conf run wide 20 / found.ts & wide_run=$!
run found 20 / found.ts || { grep -A12 'was violated' failed/found.log | head -40; tail -3 failed/found.log; exit 1; }
wait $wide_run || { grep -A12 'was violated' failed/wide.log | head -40; exit 1; }
fi
[ $part = fixed ] && exit 0

# Nobody touches anything: the picture has to stay the same, in every browser that is here.
stills=()
chrome=${CHROME:-$(command -v google-chrome || command -v chromium || command -v chrome)}
firefox=${FIREFOX:-$(command -v firefox)}
[ -n "$chrome" ] && { node still.mjs chrome "$chrome" "$url" 20 & stills+=($!); }
[ -n "$firefox" ] && { node still.mjs firefox "$firefox" "$url" 20 & stills+=($!); }
for p in "${stills[@]}"; do wait "$p" || exit 1; done

declare -A from=([home]=/ [device]=/devices/rtx-3090/ [devices]=/devices/ [compare]=/compare/)
pids=()
bad=0
for name in "${!from[@]}"; do run "$name" "$seconds" "${from[$name]}" site.ts & pids+=($!); done
for p in "${pids[@]}"; do wait "$p" || bad=1; done

wait_for=()
first() { grep -m1 -oE '^\w+ was violated' "failed/$1.log" | cut -d' ' -f1; }
for name in "${!from[@]}"; do
  [ -f "failed/$name.log" ] && property=$(first "$name") && [ -n "$property" ] || continue
  "$bombadil" browser shrink "${options[@]}" --time-limit 40s --property "$property" --trace "failed/$name" \
    --output-path "failed/$name.short" "$url${from[$name]}" site.ts >"failed/$name.shrink" 2>&1 &
  wait_for+=($!)
done
for p in "${wait_for[@]}"; do wait "$p"; done

for log in failed/*.log; do
  [ -f "$log" ] || continue
  name=$(basename "$log" .log)
  property=$(first "$name")
  if [ -z "$property" ]; then tail -5 "$log"; continue; fi
  echo; echo "== $name: $property"
  grep -m1 -A8 "^$property was violated" "$log" | tail -n +5
  if [ -f "failed/$name.short" ]; then
    echo "Fewest steps:"; "$bombadil" trace "failed/$name.short" | grep -E '^#|url:' | cut -c1-220
  else
    echo "Not seen again in a second run. The last steps before it:"
    sed "/^$property was violated/q" "$log" | grep -E '^[0-9]{2}:[0-9]{2}\.' | tail -12
  fi
done
exit $bad
