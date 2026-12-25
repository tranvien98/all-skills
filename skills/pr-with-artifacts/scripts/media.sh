#!/bin/bash
set -u
[ $# -ge 2 ] || { echo "usage: media.sh <workdir> <file>..." >&2; exit 2; }
out="$1/media"
shift
mkdir -p "$out"
limit=$((10 * 1024 * 1024))
failed=0

for src in "$@"; do
  if [ ! -f "$src" ]; then echo "MISSING $src"; failed=1; continue; fi
  file=$(basename "$src")
  ext=$(printf '%s' "${file##*.}" | tr '[:upper:]' '[:lower:]')
  stem=$(printf '%s' "${file%.*}" | python3 -c '
import re, sys, unicodedata
s = sys.stdin.read().replace("đ", "d").replace("Đ", "D")
s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
print(re.sub(r"[^a-z0-9]+", "-", s).strip("-") or "media")')

  case "$ext" in
    png|jpg|jpeg|gif|webp|svg) target=$ext ;;
    heic|heif|avif|tiff|tif|bmp) target=png ;;
    mp4|mov|webm|mkv|avi|m4v) target=mp4 ;;
    *) echo "UNSUPPORTED $src"; failed=1; continue ;;
  esac

  dest="$out/$stem.$target"
  n=2
  while [ -e "$dest" ]; do dest="$out/$stem-$n.$target"; n=$((n + 1)); done

  case "$ext" in
    png|jpg|jpeg|gif|webp|svg) cp "$src" "$dest" ;;
    heic|heif|avif|tiff|tif|bmp) sips -s format png "$src" --out "$dest" >/dev/null ;;
    *) ffmpeg -nostdin -v error -y -i "$src" -vf "scale='trunc(min(1600,iw)/2)*2':-2" -c:v libx264 -crf 26 -preset medium -pix_fmt yuv420p -c:a aac -movflags +faststart "$dest" ;;
  esac

  if [ $? -ne 0 ] || [ ! -s "$dest" ]; then echo "FAILED $src"; rm -f "$dest"; failed=1; continue; fi
  size=$(wc -c < "$dest" | tr -d ' ')
  if [ "$size" -gt "$limit" ]; then state=TOO_BIG; failed=1; else state=OK; fi
  echo "$state ./media/$(basename "$dest") $((size / 1024))KB <- $src"
done
exit $failed
