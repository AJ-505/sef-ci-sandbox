cp docs/architecture.html /tmp/arch-before.html
node scripts/architecture.ts; echo "ARCH_EXIT=$?"
echo '=== ARCH DIFF'; diff -u /tmp/arch-before.html docs/architecture.html | sed 's#/tmp/arch-before.html#docs/architecture.html#'; echo '=== END ARCH DIFF'
mkdir -p /tmp/b && cp -r src perf convex docs /tmp/b/
(pnpm exec biome check --write >/dev/null 2>&1; true)
echo '=== BIOME DIFF'; for d in src perf convex docs; do diff -ru /tmp/b/$d $d; done; echo '=== END BIOME DIFF'
echo '=== CHECK'; pnpm check; c=$?
echo '=== TYPECHECK'; pnpm typecheck; t=$?
echo '=== TEST'; pnpm test 2>&1 | tail -60; u=${PIPESTATUS[0]}
echo '=== BUILD'; pnpm build 2>&1 | tail -15; b=${PIPESTATUS[0]}
echo '=== SELFTEST'; pnpm perf:selftest 2>&1 | tail -30; s=${PIPESTATUS[0]}
echo '=== PERF'; pnpm perf 2>&1 | tail -60; p=${PIPESTATUS[0]}
echo "RESULT check=$c typecheck=$t test=$u build=$b selftest=$s perf=$p"
