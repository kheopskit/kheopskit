#!/usr/bin/env node
// Each mutant restores a broken behavior in a copy of the spec. Run the four
// races separately so one counterexample cannot mask another.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const skillDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const spec = readFileSync(path.join(skillDir, "WalletConnection.tla"), "utf8");

const findings = readFileSync(path.join(skillDir, "Findings.cfg"), "utf8");
const forgetOnly = [
	[`x.published = "live" \\/ x.retained`, `x.published = "live"`],
];

const mutants = [
	{
		code: "A: forget only while the connected extension is missing",
		scenario: "LeavesWhileHeld",
		expect: "DisconnectSticks",
		edits: forgetOnly,
	},
	{
		code: "B: leave placeholder connects waiting on disconnect",
		scenario: "DisconnectWhilePlaceholderConnectWaits",
		expect: "DisconnectSticks",
		edits: [[`Cancel(x, "ph")`, "x"]],
	},
	{
		code: "C: leave connects queued behind a disconnect",
		scenario: "DisconnectWhileConnectWaitsOnDisconnect",
		expect: "DisconnectSticks",
		edits: [[`Cancel(state, "queued")`, "state"]],
	},
	{
		code: "keep an interactive retry after a later disconnect",
		expect: "DisconnectSticks",
		edits: [
			[`Cancel(Cancel(state, "queued"), "retry")`, `Cancel(state, "queued")`],
		],
	},
	{
		code: "D: forget only after injection but before live publication",
		scenario: "DisconnectBeforeLivePublication",
		expect: "DisconnectSticks",
		edits: forgetOnly,
	},
	{
		code: "injectedWallets.ts disconnectConnected(): forget before setting `disconnecting`",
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
			[`      [] x.status = "connecting"    -> JoinPending(x, sig)\n`, ""],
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
				`THEN PauseOnWrite(x, Remember([x EXCEPT !.status = "connected", !.cur = 0]))`,
				`THEN [x EXCEPT !.status = "connected", !.cur = 0]`,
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
		const args = [];
		if (mutant.scenario) {
			const config = path.join(work, "Scenario.cfg");
			writeFileSync(
				config,
				findings.replace(/(\w+) = TRUE$/gm, (line, name) =>
					name === mutant.scenario ? line : `${name} = FALSE`,
				),
			);
			args.push(config);
		}
		let output = "";
		try {
			output = execFileSync(path.join(skillDir, "scripts/check.sh"), args, {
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
		if (mutant.scenario && broken) {
			const steps = [...output.matchAll(/^State \d+: <(\w+)>/gm)].map(
				([, action]) => action,
			);
			console.log(`       ${steps.join(" -> ")}`);
		}
		const caught = broken !== undefined;
		if (!caught) failures++;
	}
} finally {
	rmSync(work, { recursive: true, force: true });
}
process.exit(failures ? 1 : 0);
