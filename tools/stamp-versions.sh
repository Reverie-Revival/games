#!/bin/bash
# STAMP VERSIONS: makes sure iPads (and every browser) pick up new game files right after a push.
#   tools/stamp-versions.sh          rewrites the "?v=" tag on every script and style file the pages load
#   tools/stamp-versions.sh --check  only reports pages whose tags are out of date (check.sh uses this)
# The tag is a short fingerprint of the file's contents (e.g. game.js?v=3fa9c1d2). Change a file, the fingerprint
# changes, the page's address for that file changes, and no device can keep showing the old copy.
# shared/app-update.js (inside the Home Screen app) notices the changed page and reloads once.
cd "$(dirname "$0")/.." || exit 1
mode=write; [ "$1" = "--check" ] && mode=check
stale=0
while IFS= read -r page; do
  dir=$(dirname "$page")
  new=$(perl -e '
    use strict; use Digest::SHA qw(sha256_hex);
    my ($page, $dir) = @ARGV;
    local $/; open(my $fh, "<", $page) or die; my $html = <$fh>; close $fh;
    $html =~ s{((?:src|href)=")([^"?:]+\.(?:js|css))(?:\?v=[^"]*)?(")}{
      my ($a, $path, $z) = ($1, $2, $3);
      my $file = "$dir/$path";
      if (-f $file && $file !~ m{/vendor/}) {
        open(my $f, "<:raw", $file) or die; my $d = <$f>; close $f;
        $a . $path . "?v=" . substr(sha256_hex($d), 0, 8) . $z;
      } else { $a . $path . $z }
    }ge;
    print $html;' "$page" "$dir")
  if [ "$new" != "$(cat "$page")" ]; then
    stale=$((stale + 1))
    if [ "$mode" = write ]; then printf '%s\n' "$new" > "$page"; echo "  stamped $page"; else echo "  out of date: $page"; fi
  fi
done < <(find . -name "*.html" -not -path "./.git/*" -not -path "*/vendor/*")
[ "$mode" = check ] && [ "$stale" -gt 0 ] && exit 1
exit 0
