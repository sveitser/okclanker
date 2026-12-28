#!/bin/sh
# Downloads the benchmark program for this computer, starts it, and deletes it again.
# Start it with: sh -c "$(curl -fsSL https://sveitser.github.io/slopindex/bench.sh)"
# Rather build it yourself? https://github.com/sveitser/slopindex#add-a-measured-speed
set -eu
case "$(uname -s) $(uname -m)" in
  "Linux x86_64") name=linux-x64 ;;
  "Linux aarch64" | "Linux arm64") name=linux-arm64 ;;
  "Darwin arm64") name=mac-arm64 ;;
  *) echo "There is no program for $(uname -s) $(uname -m)." >&2; exit 1 ;;
esac
file=$(mktemp)
trap 'rm -f "$file"' EXIT
curl -fsSL --retry 3 "https://github.com/sveitser/slopindex/releases/latest/download/bench-$name" -o "$file" || {
  echo "The download failed. To build it yourself: https://github.com/sveitser/slopindex#build-it-yourself" >&2
  exit 1
}
chmod +x "$file"
"$file" "$@"
