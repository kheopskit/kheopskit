#!/usr/bin/env bash
# Model-checks WalletConnection.tla with TLC.
#   check.sh                  the main config; must print "No error has been found"
#   check.sh Findings.cfg     the known findings switched on; stops at the first property that breaks
#   check.sh Chart.cfg        small bounds, for a full chart
#   check.sh path/to/Any.cfg  a config anywhere, e.g. a copy with a property removed
# SPEC=path/to/Other.tla check.sh   checks another copy of the spec (used by mutants.mjs)
# TLA2TOOLS=/path/tla2tools.jar JAVA=/path/java check.sh   skips mise
set -euo pipefail

here=$(cd "$(dirname "$0")/.." && pwd)
config=${1:-$here/WalletConnection.cfg}
spec=${SPEC:-$here/WalletConnection.tla}

tlc_tool='http:tla2tools[url=https://github.com/tlaplus/tlaplus/releases/download/v1.7.4/tla2tools.jar,checksum=sha256:936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88]@1.7.4'
java_tool='java@temurin-25'

resolve_tools() {
	TLA2TOOLS="$(mise where "$tlc_tool" 2>/dev/null)/tla2tools.jar" &&
		JAVA="$(mise which java --tool "$java_tool" 2>/dev/null)" &&
		[[ -f "$TLA2TOOLS" && -x "$JAVA" ]]
}

if [[ -z "${TLA2TOOLS:-}" ]] && ! resolve_tools; then
	MISE_YES=1 mise install --quiet "$java_tool" "$tlc_tool" >&2
	resolve_tools
fi

work=$(mktemp -d "${XDG_CACHE_HOME:-$HOME/.cache}/wallet-connection.XXXXXX")
trap 'rm -rf "$work"' EXIT
cp "$spec" "$work/WalletConnection.tla"
[[ -f "$config" ]] || config="$here/$config"
cp "$config" "$work/WalletConnection.cfg"

set +e
(cd "$work" && "${JAVA:-java}" -XX:+UseParallelGC -cp "$TLA2TOOLS" tlc2.TLC \
	-workers auto -metadir "$work/states" WalletConnection.tla) >"$work/tlc.out" 2>&1
status=$?
set -e

grep -E "^Error:|is violated|No error has been found|distinct states found|^Finished" "$work/tlc.out" | grep -v "^Error: The behavior up to this point is:" || true
if grep -q "^State 1:" "$work/tlc.out"; then
	echo "Counterexample (TLC action per step; read it in words with /statechart):"
	grep -E "^State [0-9]+:" "$work/tlc.out" | sed -E 's/ line [0-9]+, col.*$/>/'
fi
if [[ $status -ne 0 ]] && ! grep -q "is violated" "$work/tlc.out"; then
	tail -30 "$work/tlc.out"
fi
exit $status
