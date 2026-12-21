import { EventEmitter } from "node:events";
import { createRequire } from "node:module";
import {
	createKheopskitStore,
	type WalletConnectPairing,
	type WalletConnectPlugin,
	type WalletConnectWallet,
} from "@kheopskit/core";
import { polkadot } from "@kheopskit/core/polkadot";
import { createMemoryStorage } from "@kheopskit/core/testing";
import { walletConnect } from "@kheopskit/core/walletconnect";
import { act, fireEvent, render, screen } from "@testing-library/react";
import {
	Activity,
	StrictMode,
	Suspense,
	startTransition,
	useLayoutEffect,
} from "react";
import { createRoot } from "react-dom/client";
import { BehaviorSubject, of } from "rxjs";
import { beforeAll, expect, it, vi } from "vitest";
import { createKheopskit } from "./createKheopskit";
import { KheopskitProvider } from "./KheopskitProvider";
import { WalletConnectDialog } from "./walletconnect";

beforeAll(() => {
	Object.assign(HTMLDialogElement.prototype, {
		showModal(this: HTMLDialogElement) {
			this.open = true;
			this.querySelector<HTMLElement>("[tabindex], button, a[href]")?.focus();
		},
		close(this: HTMLDialogElement) {
			this.open = false;
		},
	});
});

const setup = () => {
	const pairing$ = new BehaviorSubject<WalletConnectPairing | null>(null);
	const walletConnect: WalletConnectPlugin = {
		type: "walletconnect",
		metadata: { name: "Demo", url: "", icons: [], description: "" },
		getWallet$: () => of(null),
		pairing$,
	};
	return { pairing$, config: { platforms: [polkadot()], walletConnect } };
};

it("renders a pending pairing and routes cancel and retry to the current request", async () => {
	const { pairing$, config } = setup();
	const cancel = vi.fn(() => pairing$.next(null));
	const retry = vi.fn();
	const { container, unmount } = render(
		<KheopskitProvider config={config}>
			<WalletConnectDialog />
		</KheopskitProvider>,
	);
	const dialog = container.querySelector("dialog");
	if (!dialog) throw Error("No dialog");
	expect(screen.queryByRole("dialog")).toBeNull();
	act(() => pairing$.next({ status: "connecting", cancel }));
	const heading = screen.getByRole("heading", { name: "WalletConnect" });
	expect(heading).toHaveFocus();
	expect(heading).toHaveAttribute("tabindex", "-1");
	expect(screen.getByRole("status", { name: "Preparing code" })).toBeTruthy();
	expect(
		screen.getByRole("button", { name: "Copy link" }).hasAttribute("disabled"),
	).toBe(true);
	const close = screen.getByRole("button", { name: "Close" });
	close.focus();
	act(() => pairing$.next({ status: "pending", uri: "wc:test@2", cancel }));
	expect(close).toHaveFocus();
	expect(
		screen.getByRole("dialog").querySelector("a")?.getAttribute("href"),
	).toBe("wc:test@2");
	await screen.findByTitle("WalletConnect pairing code");
	expect(screen.queryByText("Waiting for approval")).toBeNull();
	fireEvent.click(screen.getByText("WalletConnect"));
	expect(cancel).not.toHaveBeenCalled();
	fireEvent.click(screen.getByRole("button", { name: "Close" }));
	expect(cancel).toHaveBeenCalledOnce();
	expect(screen.queryByRole("dialog")).toBeNull();
	act(() =>
		pairing$.next({ status: "error", reason: "expired", retry, cancel }),
	);
	expect(screen.getByRole("heading", { name: "WalletConnect" })).toHaveFocus();
	fireEvent.click(screen.getByText("New code"));
	expect(retry).toHaveBeenCalledOnce();
	const backdrop = { clientX: 20, clientY: 20 };
	fireEvent.pointerDown(dialog, backdrop);
	fireEvent.pointerUp(dialog, backdrop);
	fireEvent.click(dialog, backdrop);
	expect(cancel).toHaveBeenCalledTimes(2);
	expect(screen.queryByRole("dialog")).toBeNull();
	unmount();
	expect(pairing$.observed).toBe(false);
});

it("applies shared and per-part classes through the pairing states", async () => {
	const { pairing$, config } = setup();
	const cancel = vi.fn();
	const { container } = render(
		<KheopskitProvider config={config}>
			<style>{".pill { display: flex }"}</style>
			<WalletConnectDialog
				className="brand"
				classNames={{
					content: "panel",
					title: "heading",
					closeButton: "dismiss",
					closeIcon: "icon",
					instructions: "help",
					qrCode: "frame",
					loading: "spinner",
					error: "message",
					action: "pill",
					copyButton: "copy",
					openWalletButton: "open-wallet",
					retryButton: "retry",
				}}
			/>
		</KheopskitProvider>,
	);
	act(() => pairing$.next({ status: "connecting", cancel }));
	const dialog = screen.getByRole("dialog");
	expect(dialog).toHaveClass("kheopskit-wc", "brand");
	expect(dialog).toHaveAttribute("data-state", "loading");
	const heading = screen.getByRole("heading");
	expect(heading.parentElement).toHaveClass("panel");
	expect(heading).toHaveClass("heading");
	const close = screen.getByRole("button", { name: "Close" });
	expect(close).toHaveClass("dismiss");
	expect(close).not.toHaveClass("pill");
	expect(close.querySelector("svg")).toHaveClass("icon");
	expect(screen.getByRole("status")).toHaveClass("frame", "spinner");

	act(() => pairing$.next({ status: "pending", uri: "wc:test@2", cancel }));
	expect(dialog).toHaveAttribute("data-state", "pending");
	await screen.findByTitle("WalletConnect pairing code");
	expect(container.querySelector(".frame")).not.toHaveClass("spinner");
	expect(screen.getByText(/Scan this code/).parentElement).toHaveClass("help");
	expect(screen.getByText("Copy link")).toHaveClass("pill", "copy");
	expect(screen.getByText("Open wallet")).toHaveClass("pill", "open-wallet");
	expect(screen.getByText("Copy link")).toHaveStyle({ display: "flex" });
	expect(screen.getByText("Open wallet")).not.toBeVisible();

	act(() =>
		pairing$.next({
			status: "error",
			reason: "expired",
			cancel,
			retry: vi.fn(),
		}),
	);
	expect(dialog).toHaveAttribute("data-state", "error");
	expect(screen.getByRole("alert")).toHaveClass("message");
	expect(screen.getByRole("alert")).not.toHaveClass("frame");
	expect(screen.getByText("New code")).toHaveClass("pill", "retry");
	expect(screen.getByText("Copy link")).toHaveClass("pill", "copy");
	expect(screen.getByText("New code")).toHaveStyle({ display: "flex" });
	expect(screen.getByText("Copy link")).not.toBeVisible();
	act(() => pairing$.next(null));
	expect(dialog).not.toHaveAttribute("data-state");
});

it("lets part classes override defaults without weakening uncustomized dialogs", () => {
	const { pairing$, config } = setup();
	const view = (custom: boolean) => (
		<KheopskitProvider config={config}>
			<style>
				{
					".preview { display: block } .code { display: flex } .close { position: static }"
				}
			</style>
			<WalletConnectDialog
				classNames={custom ? { qrCode: "preview" } : undefined}
			/>
		</KheopskitProvider>
	);
	const { rerender } = render(view(false));
	act(() => pairing$.next({ status: "connecting", cancel: vi.fn() }));
	const code = screen.getByRole("status");
	const close = screen.getByRole("button", { name: "Close" });
	expect(code).toHaveClass("code", "loading");
	expect(close).toHaveClass("close");
	expect(getComputedStyle(code).display).toBe("grid");
	rerender(view(true));
	expect(getComputedStyle(close).position).toBe("absolute");
	expect(getComputedStyle(code).display).toBe("block");
});

it("keeps the pending pairing when a drag crosses the dialog boundary", async () => {
	const { pairing$, config } = setup();
	const cancel = vi.fn(() => pairing$.next(null));
	pairing$.next({ status: "pending", uri: "wc:test@2", cancel });
	render(
		<KheopskitProvider config={config}>
			<WalletConnectDialog />
		</KheopskitProvider>,
	);
	const dialog = screen.getByRole("dialog");
	const copy = screen.getByRole("button", { name: "Copy link" });
	const description = screen.getByText(
		"Scan this code with your mobile wallet.",
	);
	const code = await screen.findByTitle("WalletConnect pairing code");
	vi.spyOn(dialog, "getBoundingClientRect").mockReturnValue(
		new DOMRect(100, 100, 300, 400),
	);
	const outside = { clientX: 20, clientY: 20 };
	const inside = { clientX: 150, clientY: 150 };

	// Chromium can send the click to the common ancestor of the two targets.
	for (const start of [copy, description]) {
		fireEvent.pointerDown(start, inside);
		fireEvent.pointerUp(dialog, outside);
		fireEvent.click(dialog, outside);
	}
	fireEvent.pointerDown(dialog, outside);
	fireEvent.pointerUp(copy, inside);
	fireEvent.click(dialog, inside);
	// Touch capture can keep the dialog as the target and click at the press.
	fireEvent.pointerDown(dialog, outside);
	fireEvent.pointerUp(dialog, inside);
	fireEvent.click(dialog, outside);
	fireEvent.pointerDown(dialog, inside);
	fireEvent.pointerUp(dialog, outside);
	fireEvent.click(dialog, inside);
	expect(cancel).not.toHaveBeenCalled();
	expect(code).toBeInTheDocument();

	fireEvent.pointerDown(dialog, outside);
	fireEvent.pointerUp(dialog, outside);
	fireEvent.click(dialog, outside);
	expect(cancel).toHaveBeenCalledOnce();
	expect(screen.queryByRole("dialog")).toBeNull();
});

it.each([
	{ status: "connecting" },
	{ status: "pending", uri: "wc:test@2" },
] as const)(
	"cancels a $status attempt on unmount only when opted in",
	async (attempt) => {
		const { pairing$, config } = setup();
		const cancel = vi.fn();
		pairing$.next({ ...attempt, cancel });
		const view = (cancelOnUnmount?: boolean) => (
			<KheopskitProvider config={config}>
				<WalletConnectDialog cancelOnUnmount={cancelOnUnmount} />
			</KheopskitProvider>
		);
		render(view()).unmount();
		await Promise.resolve();
		expect(cancel).not.toHaveBeenCalled();
		const { unmount } = render(view(true));
		unmount();
		await Promise.resolve();
		expect(cancel).toHaveBeenCalledOnce();
		expect(pairing$.observed).toBe(false);
	},
);

it("keeps a pending code through Strict Mode replay, picker close and prop changes", async () => {
	const { pairing$, config } = setup();
	const cancel = vi.fn();
	pairing$.next({ status: "pending", uri: "wc:test@2", cancel });
	const view = (picker: boolean, cancelOnUnmount: boolean) => (
		<StrictMode>
			<KheopskitProvider config={config}>
				{picker && <div>Wallet picker</div>}
				<WalletConnectDialog cancelOnUnmount={cancelOnUnmount} />
			</KheopskitProvider>
		</StrictMode>
	);
	const { rerender, unmount } = render(view(true, true));
	await screen.findByTitle("WalletConnect pairing code");
	rerender(view(false, true));
	await Promise.resolve();
	expect(cancel).not.toHaveBeenCalled();
	rerender(view(false, false));
	unmount();
	await Promise.resolve();
	expect(cancel).not.toHaveBeenCalled();
});

it("leaves an approved session and a retryable error alone", async () => {
	const { pairing$, config } = setup();
	const cancel = vi.fn();
	for (const outcome of [
		null,
		{ status: "error", reason: "expired", retry: vi.fn(), cancel },
	] as const) {
		pairing$.next({ status: "pending", uri: "wc:test@2", cancel });
		const { unmount } = render(
			<KheopskitProvider config={config}>
				<WalletConnectDialog cancelOnUnmount />
			</KheopskitProvider>,
		);
		act(() => {
			pairing$.next(outcome);
			unmount();
		});
		await Promise.resolve();
		expect(cancel).not.toHaveBeenCalled();
	}
});

it.each([
	["removed", true],
	["removed in a transition", true],
	["removed in a transition", false],
	["hidden", true],
	["hidden", false],
	["hidden in a transition", true],
	["hidden in a transition", false],
] as const)(
	"protects a new screen's pairing when the dialog is %s (previous attempt: %s)",
	async (transition, active) => {
		const { pairing$, config } = setup();
		const previous = vi.fn();
		const next = vi.fn();
		const hidden = transition.startsWith("hidden");
		const concurrent = transition.endsWith("in a transition");
		const StartNext = () => {
			useLayoutEffect(() => {
				const start = () =>
					pairing$.next({ status: "connecting", cancel: next });
				if (concurrent) queueMicrotask(start);
				else start();
			}, []);
			return null;
		};
		const view = (leaving: boolean) => (
			<KheopskitProvider config={config}>
				{(!leaving || hidden) && (
					<Activity mode={leaving ? "hidden" : "visible"}>
						<WalletConnectDialog cancelOnUnmount />
					</Activity>
				)}
				{leaving && <StartNext />}
			</KheopskitProvider>
		);
		const container = document.body.appendChild(document.createElement("div"));
		const root = createRoot(container);
		const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
		const actEnvironment = env.IS_REACT_ACT_ENVIRONMENT;
		try {
			act(() => root.render(view(false)));
			if (active)
				act(() => pairing$.next({ status: "connecting", cancel: previous }));
			if (concurrent) {
				// act flushes passive cleanup before the new screen's microtasks.
				env.IS_REACT_ACT_ENVIRONMENT = false;
				startTransition(() => root.render(view(true)));
				await vi.waitFor(() => expect(pairing$.observed).toBe(false));
			} else {
				act(() => root.render(view(true)));
			}
			await Promise.resolve();
			expect(next).not.toHaveBeenCalled();
			expect(previous).toHaveBeenCalledTimes(active && !hidden ? 1 : 0);
		} finally {
			env.IS_REACT_ACT_ENVIRONMENT = actEnvironment;
			act(() => root.unmount());
			container.remove();
		}
		await Promise.resolve();
		expect(next).not.toHaveBeenCalled();
	},
);

it.each([
	["unmount", "new"],
	["unmount", "replacement"],
	["unmount", "approved"],
	["unmount", "error"],
	["reveal then unmount", "new"],
] as const)(
	"uses the latest pairing on %s when the request changes during Suspense (%s)",
	async (exit, outcome) => {
		const { pairing$, config } = setup();
		const previous = vi.fn();
		const cancel = vi.fn();
		const blocked = new Promise<never>(() => {});
		const Suspend = () => {
			throw blocked;
		};
		const view = (loading: boolean) => (
			<KheopskitProvider config={config}>
				<Suspense fallback="Loading">
					{loading && <Suspend />}
					<WalletConnectDialog cancelOnUnmount />
				</Suspense>
			</KheopskitProvider>
		);
		const { rerender, unmount } = render(view(false));
		if (outcome !== "new")
			act(() => pairing$.next({ status: "connecting", cancel: previous }));
		rerender(view(true));
		expect(screen.getByText("Loading")).toBeVisible();
		act(() => {
			if (outcome === "approved") pairing$.next(null);
			else if (outcome === "error")
				pairing$.next({
					status: "error",
					reason: "expired",
					retry: vi.fn(),
					cancel,
				});
			else pairing$.next({ status: "pending", uri: "wc:test@2", cancel });
		});
		expect(cancel).not.toHaveBeenCalled();
		if (exit === "reveal then unmount") {
			rerender(view(false));
			await screen.findByTitle("WalletConnect pairing code");
			unmount();
		} else {
			unmount();
		}
		await Promise.resolve();
		expect(previous).not.toHaveBeenCalled();
		expect(cancel).toHaveBeenCalledTimes(
			outcome === "new" || outcome === "replacement" ? 1 : 0,
		);
	},
);

it.each(["unmount", "approve", "reveal"])(
	"leaves pairing active while Activity hides the dialog, then %s",
	async (action) => {
		const { pairing$, config } = setup();
		const cancel = vi.fn();
		const view = (mode: "visible" | "hidden") => (
			<KheopskitProvider config={config}>
				<Activity mode={mode}>
					<WalletConnectDialog cancelOnUnmount />
				</Activity>
			</KheopskitProvider>
		);
		const { rerender, unmount } = render(view("visible"));
		act(() => pairing$.next({ status: "connecting", cancel }));
		rerender(view("hidden"));
		await Promise.resolve();
		expect(cancel).not.toHaveBeenCalled();
		if (action === "approve") act(() => pairing$.next(null));
		if (action === "reveal") rerender(view("visible"));
		unmount();
		await Promise.resolve();
		expect(cancel).toHaveBeenCalledTimes(action === "reveal" ? 1 : 0);
	},
);

// Universal Provider is a peer of core, so resolve the mock from there.
const init = vi.fn();
const core = createRequire(import.meta.resolve("@kheopskit/core"));
vi.doMock(core.resolve("@walletconnect/universal-provider"), () => ({
	UniversalProvider: { init },
}));

it.each([
	[false, "after", "connected"],
	[true, "after", "disconnected"],
	[true, "before", "connected"],
] as const)(
	"with cancelOnUnmount=%s, approval %s unmount leaves the wallet %s for external subscribers",
	async (cancelOnUnmount, approval, expected) => {
		const session = {
			topic: "approved",
			namespaces: {
				polkadot: {
					accounts: [
						"polkadot:dot:5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
					],
				},
			},
			peer: { metadata: { name: "Test wallet", icons: [] } },
		};
		let approve = () => {};
		const provider = Object.assign(new EventEmitter(), {
			session: undefined as typeof session | undefined,
			client: {
				proposal: { getAll: () => [] },
				core: {
					relayer: Object.assign(new EventEmitter(), { connected: true }),
					pairing: { disconnect: async () => {} },
				},
			},
			connect: () =>
				new Promise<typeof session>((resolve) => {
					approve = () => {
						provider.session = session;
						resolve(session);
					};
				}),
			disconnect: vi.fn(async () => {
				provider.session = undefined;
			}),
		});
		init.mockResolvedValueOnce(provider);
		const store = createKheopskitStore({ storage: createMemoryStorage() });
		const { KheopskitProvider, kheopskit$ } = createKheopskit(
			{
				platforms: [polkadot()],
				walletConnect: walletConnect({
					projectId: "test",
					metadata: { name: "Demo", url: "", icons: [], description: "" },
					networks: [{ caipNetworkId: "polkadot:dot" }],
				}),
			},
			{ store },
		);
		let wallet: WalletConnectWallet | undefined;
		const exposedAccounts: number[] = [];
		const sub = kheopskit$.subscribe((state) => {
			wallet = state.wallets.find((w) => w.type === "walletconnect");
			exposedAccounts.push(state.accounts.length);
		});
		try {
			await vi.waitFor(() => expect(wallet).toBeDefined());
			const { unmount } = render(
				<KheopskitProvider>
					<WalletConnectDialog cancelOnUnmount={cancelOnUnmount} />
				</KheopskitProvider>,
			);
			await act(async () => {
				await wallet?.connect();
				provider.emit("display_uri", "wc:test@2");
			});
			await screen.findByTitle("WalletConnect pairing code");
			if (approval === "before") {
				await act(async () => approve());
				expect(wallet?.status).toBe("connected");
			}
			unmount();
			if (approval === "after") approve();
			if (expected === "disconnected") {
				await vi.waitFor(() =>
					expect(provider.disconnect).toHaveBeenCalledOnce(),
				);
				expect(exposedAccounts.every((count) => count === 0)).toBe(true);
			} else {
				await vi.waitFor(() => expect(exposedAccounts.at(-1)).toBe(1));
				expect(provider.disconnect).not.toHaveBeenCalled();
			}
			expect(wallet?.status).toBe(expected);
		} finally {
			sub.unsubscribe();
			store.destroy();
		}
	},
);
