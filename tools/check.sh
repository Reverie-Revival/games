#!/bin/bash
# CHECK EVERYTHING before pushing (pushing publishes the live site).
#   tools/check.sh
# 1. Syntax-checks every JavaScript file (the frozen PeerJS copy is skipped).
# 2. Confirms the PeerJS copy is unchanged.
# 3. Makes sure every game has its files, a homepage cabinet and screenshots.
# 3c. Makes sure every page's script and style ?v= tags match the files (tools/stamp-versions.sh fixes them).
# 4. Looks for personal details that must never go in this public repo.
# 5. Plays Gloop Patrol in the terminal, alone and as a team of 4.
# 10. Plays Hero Brawl (Free Fight) in the terminal.
# 6. Plays Thunder Hero in the terminal, alone and as a team of 3 (host plus a second device).
# 8. Tests Thunder Hero's flying, web-slinging, dash and teammate-stacking moves.
# 9. Tests Thunder Hero's little enemies, gems and coin bonus.
# 11. Tests Thunder Hero's climbable walls, cracked blocks and high ledges.
# Uses macOS's built-in JavaScript engine (jsc), so nothing needs installing.
cd "$(dirname "$0")/.." || exit 1
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
problems=0
say_problem() { echo "  PROBLEM: $1"; problems=$((problems + 1)); }

echo "1. Syntax check"
while IFS= read -r f; do
  out=$("$JSC" -e "checkSyntax('$f')" 2>&1)
  [ -n "$out" ] && say_problem "$f: $out"
done < <(find . -name "*.js" -not -path "./shared/vendor/*" -not -path "./.git/*" -not -path "./tools/tests/*")
echo "   done"

echo "2. PeerJS copy unchanged"
expected="7604d8c31bec4f134b0d15c2d80b1d095ea18af005354f439f14291fcd7b4168"
actual=$(shasum -a 256 shared/vendor/peerjs/peerjs.min.js | cut -d' ' -f1)
[ "$actual" = "$expected" ] && echo "   ok" || say_problem "shared/vendor/peerjs/peerjs.min.js has changed"

echo "3. Every game has its files, a cabinet and screenshots"
for dir in */; do
  game=${dir%/}
  [ -f "$game/game.js" ] || continue
  [ -f "$game/index.html" ] || say_problem "$game has no index.html"
  grep -q "href=\"$game/index.html\"" index.html || say_problem "$game has no cabinet on the homepage"
  ls "thumbs/$game/1.jpg" >/dev/null 2>&1 || say_problem "$game has no thumbs/$game/1.jpg"
done
echo "   done"

echo "3b. App icons are saved in git (a .gitignore slip once left them out)"
for f in icons/apple-touch-icon.png icons/icon-192.png icons/icon-512.png icons/favicon-32.png manifest.webmanifest; do
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 || git diff --cached --name-only | grep -qx "$f" || say_problem "$f is not in git"
done
echo "   done"

echo "3c. Every page's file versions are stamped (so iPads get new files right after a push)"
tools/stamp-versions.sh --check || say_problem "file versions are out of date: run tools/stamp-versions.sh, then commit"
echo "   done"

echo "4. No personal details in files git will publish"
# Words that would point to the family. Add to this list if needed.
hits=$(git ls-files -co --exclude-standard | grep -v -E '^tools/check.sh$|\.jpg$|\.png$|^shared/vendor/' \
  | xargs grep -l -I -i -E "Jim's|Belden|beja0502|year-old|my son|our son" 2>/dev/null)
[ -z "$hits" ] && echo "   ok" || say_problem "check these files for personal details: $hits"

echo "5. Gloop Patrol test run"
result=$("$JSC" tools/tests/gloop-patrol.js -- "$PWD" 2>&1)
echo "$result" | sed 's/^/   /'
echo "$result" | grep -q -E "FAIL|Exception" && say_problem "Gloop Patrol test run failed"

echo "6. Thunder Hero test run (alone, and as a team of 3 with a second device)"
result=$("$JSC" tools/tests/thunder-hero.js -- "$PWD" 2>&1)
echo "$result" | sed 's/^/   /'
echo "$result" | grep -q -E "FAIL|Exception|Error" && say_problem "Thunder Hero test run failed"

echo "7. Thunder Hero attack tests (hostile messages, joining and leaving, edge cases)"
result=$("$JSC" tools/tests/thunder-hero-adversarial.js -- "$PWD" 2>&1)
echo "$result" | grep -v "^ok" | sed 's/^/   /'
echo "$result" | grep -q -E "BUG|Exception" && say_problem "Thunder Hero attack tests found a problem"

echo "8. Thunder Hero moves (flying, web-slinging, Star Shield dash, standing on teammates)"
result=$("$JSC" tools/tests/thunder-hero-moves.js -- "$PWD" 2>&1)
echo "$result" | sed 's/^/   /'
echo "$result" | grep -q -E "FAIL|Exception|Error" && say_problem "Thunder Hero moves test failed"

echo "9. Thunder Hero enemies, gems and the coin bonus"
result=$("$JSC" tools/tests/thunder-hero-enemies.js -- "$PWD" 2>&1)
echo "$result" | sed 's/^/   /'
echo "$result" | grep -q -E "FAIL|Exception|Error" && say_problem "Thunder Hero enemies test failed"

echo "10. Hero Brawl test run (menus, every arena and difficulty, orbs, lives, finisher)"
result=$("$JSC" tools/tests/brawl.js -- "$PWD" 2>&1)
echo "$result" | sed 's/^/   /'
echo "$result" | grep -q -E "FAIL|Exception|Error" && say_problem "Hero Brawl test run failed"

echo "11. Thunder Hero course (climbable walls, cracked blocks, high ledges)"
result=$("$JSC" tools/tests/thunder-hero-course.js -- "$PWD" 2>&1)
echo "$result" | sed 's/^/   /'
echo "$result" | grep -q -E "FAIL|Exception|Error" && say_problem "Thunder Hero course test failed"

echo
if [ "$problems" -eq 0 ]; then echo "All checks passed."; else echo "$problems problem(s) found."; exit 1; fi
