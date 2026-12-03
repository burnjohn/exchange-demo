#!/usr/bin/env bash
# Every relative link in the repository's markdown points at a file or folder that exists.
#
#   scripts/check-doc-links.sh
#
# Checks `[text](path)` and `[text](path#anchor)` in tracked and new (not ignored) *.md files. Skips external
# links (http, https, mailto) and fenced code blocks. An anchor into a markdown file (`file.md#section`, or `#section`
# in the same file) must match one of its headings, slugged the way GitHub does it for ASCII headings. Prints `file:line: target` for each broken link; exits 1 if there is one, else prints
# `doc links OK (<n> links in <m> files)`.
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT" || exit 2

files=0
links=0
broken=0

# Heading slugs of a markdown file, one per line (GitHub style: lower case, drop punctuation, spaces to hyphens,
# "-1", "-2" for repeats). Headings inside fenced code blocks do not count.
slugs() {
  awk '
    /^[ \t]*(```|~~~)/ { fence = !fence; next }
    fence { next }
    /^#+[ \t]/ {
      h = $0
      sub(/^#+[ \t]+/, "", h); sub(/[ \t]+#*[ \t]*$/, "", h)
      h = tolower(h)
      gsub(/[^a-z0-9 _-]/, "", h)
      gsub(/ /, "-", h)
      if (h in seen) { seen[h]++; print h "-" seen[h] } else { seen[h] = 0; print h }
    }
  ' "$1"
}

while IFS= read -r file; do
  [[ -f "$file" ]] || continue
  files=$((files + 1))
  dir="$(dirname "$file")"
  # awk prints "line<TAB>target" for every inline link outside fenced code blocks and inline code spans.
  while IFS=$'\t' read -r line target; do
    [[ -n "$target" ]] || continue
    links=$((links + 1))
    case "$target" in
      http://*|https://*|mailto:*) continue ;;
    esac
    path="${target%%#*}"
    path="${path%%\?*}"
    path="${path//%20/ }"
    anchor=""
    [[ "$target" == *"#"* ]] && anchor="${target#*#}"
    if [[ -z "$path" ]]; then
      resolved="$file"
    elif [[ "$path" == /* ]]; then
      resolved="$ROOT$path"
    else
      resolved="$dir/$path"
    fi
    if [[ ! -e "$resolved" ]]; then
      echo "$file:$line: $target"
      broken=$((broken + 1))
    elif [[ -n "$anchor" && -f "$resolved" && "$resolved" == *.md ]] && ! slugs "$resolved" | grep -xF -- "$anchor" >/dev/null; then
      echo "$file:$line: $target (no such heading)"
      broken=$((broken + 1))
    fi
  done < <(awk '
    /^[ \t]*(```|~~~)/ { fence = !fence; next }
    fence { next }
    {
      s = $0
      gsub(/`[^`]*`/, "", s)
      while (match(s, /\]\([^)[:space:]]+( "[^"]*")?\)/)) {
        t = substr(s, RSTART + 2, RLENGTH - 3)
        sub(/ ".*$/, "", t)
        sub(/^</, "", t); sub(/>$/, "", t)
        print NR "\t" t
        s = substr(s, RSTART + RLENGTH)
      }
    }
  ' "$file")
done < <(git ls-files --cached --others --exclude-standard -- '*.md' | sort -u)

if [[ $broken -gt 0 ]]; then
  echo "doc links FAILED: $broken broken of $links links in $files files"
  exit 1
fi
echo "doc links OK ($links links in $files files)"
