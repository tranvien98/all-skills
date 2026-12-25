#!/bin/bash
set -u
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || { echo "error=not_a_git_repo"; exit 1; }

url=$(git remote get-url origin 2>/dev/null || true)
[ -n "$url" ] || { echo "error=no_origin_remote"; exit 1; }
clean=$(printf '%s' "$url" | sed -E 's#^[a-z+]+://##; s#^[^@/]*@##; s#\.git$##')
host=$(printf '%s' "$clean" | sed -E 's#[:/].*$##')
repo=$(printf '%s' "$clean" | sed -E 's#^[^:/]+(:[0-9]+/|:|/)##')
branch=$(git branch --show-current)

echo "host=$host"
echo "repo=$repo"
echo "branch=${branch:-DETACHED}"
echo "upstream=$(git rev-parse --abbrev-ref --symbolic-full-name '@{upstream}' 2>/dev/null || echo none)"
echo "dirty=$(git status --porcelain | wc -l | tr -d ' ')"

template=$(git ls-files | grep -iE '(^|/)pull_request_template(\.md|/)' | head -1)
echo "pr_template=${template:-none}"

if [ "$host" != "github.com" ]; then
  echo "gh=skip"
  exit 0
fi

command -v gh >/dev/null || { echo "gh=missing"; exit 1; }
version=$(gh --version | head -1 | awk '{print $3}')
oldest=$(printf '2.99.0\n%s\n' "$version" | sort -V | head -1)
if [ "$oldest" = "2.99.0" ]; then echo "gh=ok $version"; else echo "gh=old $version"; fi
gh auth status -h github.com >/dev/null 2>&1 || { echo "gh=noauth"; exit 1; }
if gh pr-artifact --help >/dev/null 2>&1; then echo "pr_artifact=ok"; else echo "pr_artifact=missing"; fi

default=$(gh repo view "$repo" --json defaultBranchRef --jq .defaultBranchRef.name)
bases=$(gh pr list -R "$repo" --state merged --limit 60 --json baseRefName,headRefName --jq '
  ([.[].baseRefName] | unique) as $b
  | [.[] | select(.headRefName as $h | $b | index($h) | not)]
  | group_by(.baseRefName) | map({name: .[0].baseRefName, n: length}) | sort_by(-.n)
  | map("\(.name)(\(.n))") | join(" ")')
targets=$(gh pr list -R "$repo" --state merged --limit 60 --json baseRefName --jq '[.[].baseRefName] | unique | .[]')

shared=no
if [ "$branch" = "$default" ] || printf '%s\n' "$targets" | grep -qxF -- "$branch"; then shared=yes; fi

echo "default=$default"
echo "shared_branch=$shared"
echo "base_guess=${bases:-$default}"
echo "pr=$(gh pr list -R "$repo" --head "$branch" --state open --json number,baseRefName,url --jq 'map("\(.number) -> \(.baseRefName) \(.url)") | join(", ")' | sed 's/^$/none/')"
