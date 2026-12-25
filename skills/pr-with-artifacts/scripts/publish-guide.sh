#!/bin/bash
set -u
[ $# -eq 5 ] || { echo "usage: publish-guide.sh <workdir> <owner/repo> <pr> <name> <file.html|file.md>" >&2; exit 2; }
cd "$1" || exit 2
repo=$2 pr=$3 name=$4 doc=$5
[ -s "$doc" ] || { echo "error=no_file $doc"; exit 1; }

args=()
case "$doc" in
  *.html)
    blocked=$(grep -oiE '<script|<(img|video|source|iframe|link)[^>]*(src|href)="?[^d"][^ >]{0,60}|url\(["'"'"']?(https?:|\./)[^)]{0,60}|@import[^;]{0,60}' "$doc" | sort | uniq -c)
    if [ -n "$blocked" ]; then echo "error=blocked_by_github"; echo "$blocked"; exit 1; fi
    type=embedded_html ;;
  *.md)
    missing=0
    while IFS= read -r file; do
      [ -n "$file" ] || continue
      if [ -f "$file" ]; then args+=(--attach "$file"); else echo "MISSING $file"; missing=1; fi
    done < <(grep -oE '!\[[^]]*\]\(\./[^)]+\)' "$doc" | sed -E 's/^!\[[^]]*\]\((.*)\)$/\1/' | awk '!seen[$0]++')
    [ "$missing" -eq 0 ] || exit 1
    files=$((${#args[@]} / 2))
    echo "attachments=$files"
    [ "$files" -le 50 ] || { echo "error=over_50_attachments"; exit 1; }
    type=generic ;;
  *) echo "error=unsupported_type $doc"; exit 2 ;;
esac

gh pr-artifact publish "$pr" -R "$repo" --name "$name" --type "$type" --body-file "$doc" --commit '' ${args[@]+"${args[@]}"}
code=$?

number=$(gh pr-artifact list "$pr" -R "$repo" --commit all --json number,name,updatedAt --jq '.[] | [.updatedAt, .number, .name] | @tsv' \
  | awk -F'\t' -v n="$name" '$3 == n' | sort | tail -1 | cut -f2)
[ -n "$number" ] || { echo "error=not_published"; exit 1; }
gh pr-artifact view "$pr" "$number" -R "$repo" --json body --jq .body > "published.$doc"
left=$(grep -c '](\./' "published.$doc")
echo "url=https://github.com/$repo/pull/$pr/artifacts/$number"
echo "local_links_left=$left"
[ "$code" -eq 0 ] && [ "$left" -eq 0 ]
