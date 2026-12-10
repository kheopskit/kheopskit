#!/usr/bin/env node
// Checks that the main config still catches each mutant below: a copy of the
// spec that mirrors a one-line break in the code. Any property breaking counts
// (TLC reports the first it finds). Exits 1 when a mutant passes, or when its
// text no longer matches the spec; then update the mutant.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const skillDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const spec = readFileSync(path.join(skillDir, "WalletConnection.tla"), "utf8");

const mutants = [
	{
		code: "injectedWallets.ts disconnectConnected(): forget before setting `disconnecting` (the order before #236)",
		expect: "DisconnectSticks",
		edits: [
			[
				`                                      !.status = "disconnecting", !.cur = d,\n                                      !.calls[c].d = d])`,
				`                                      !.calls[c].d = d])`,
			],
			[
				"               ELSE AskPlatformDisconnect(y, d)",
				`               ELSE AskPlatformDisconnect([y EXCEPT !.status = "disconnecting", !.cur = d], d)`,
			],
			[
				`s.frame.k = "forgotConnected"   -> AskPlatformDisconnect(x, s.frame.d)`,
				`s.frame.k = "forgotConnected"   -> AskPlatformDisconnect([x EXCEPT !.status = "disconnecting", !.cur = s.frame.d], s.frame.d)`,
			],
		],
	},
	{
		code: "reconnectPolicy.ts attempt(): drop `settledWalletIds.add(walletId)`",
		expect: "AutoReconnectAsksOnce",
		edits: [
			[
				"    /\\ s' = EngineConnect([s EXCEPT !.policySettled = TRUE], FALSE, TRUE)",
				"    /\\ s' = EngineConnect(s, FALSE, TRUE)",
			],
		],
	},
	{
		code: "injectedWallets.ts connect(): drop the `connecting` branch that joins the pending attempt",
		expect: "AskedOnce",
		edits: [
			[`      [] x.status = "connecting"    -> Join(x, x.cur, sig)\n`, ""],
		],
	},
	{
		code: "injectedWallets.ts disconnect(): drop `current.abort()` for a connecting wallet",
		expect: "DisconnectSticks",
		edits: [
			[`               [] f.st = "connecting" -> GuardedAbort(x, f.a)\n`, ""],
		],
	},
	{
		code: "injectedWallets.ts forgetAndDisconnect(): drop `store.rememberWallet` after a refused platform disconnect",
		expect: "ConnectedIsRemembered",
		edits: [
			[
				`                    THEN Pause(Remember([x EXCEPT !.status = "connected", !.cur = 0]),`,
				`                    THEN Pause(([x EXCEPT !.status = "connected", !.cur = 0]),`,
			],
		],
	},
];

const work = mkdtempSync(
	path.join(
		process.env.XDG_CACHE_HOME ?? path.join(homedir(), ".cache"),
		"wallet-connection-mutants-",
	),
);
let failures = 0;
try {
	for (const [index, mutant] of mutants.entries()) {
		let text = spec;
		for (const [from, to] of mutant.edits) {
			if (!text.includes(from)) {
				console.log(
					`STALE  ${mutant.code}\n       its text is no longer in the spec: ${from.split("\n")[0].trim()}`,
				);
				failures++;
				text = undefined;
				break;
			}
			text = text.replace(from, to);
		}
		if (text === undefined) continue;
		const file = path.join(work, `Mutant${index + 1}.tla`);
		writeFileSync(file, text);
		let output = "";
		try {
			output = execFileSync(path.join(skillDir, "scripts/check.sh"), [], {
				env: { ...process.env, SPEC: file },
				encoding: "utf8",
				stdio: ["ignore", "pipe", "inherit"],
			});
		} catch (error) {
			output = error.stdout ?? "";
		}
		const broken = output.match(/Invariant (\w+) is violated/)?.[1];
		if (!broken && !output.includes("No error has been found")) {
			console.log(
				`ERROR  ${mutant.code}\n       TLC did not finish:\n${output}`,
			);
			failures++;
			continue;
		}
		console.log(
			`${broken ? "CAUGHT" : "MISSED"} ${mutant.code}\n       ${broken ? `${broken} breaks` : "every property holds"} (written for ${mutant.expect})`,
		);
		const caught = broken !== undefined;
		if (!caught) failures++;
	}
} finally {
	rmSync(work, { recursive: true, force: true });
}
process.exit(failures ? 1 : 0);
