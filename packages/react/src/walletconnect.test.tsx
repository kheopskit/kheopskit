import type {
	WalletConnectPairing,
	WalletConnectPlugin,
} from "@kheopskit/core";
import { polkadot } from "@kheopskit/core/polkadot";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode, useLayoutEffect } from "react";
import { BehaviorSubject, of } from "rxjs";
import { beforeAll, expect, it, vi } from "vitest";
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
	fireEvent.click(dialog);
	expect(cancel).toHaveBeenCalledTimes(2);
	expect(screen.queryByRole("dialog")).toBeNull();
	unmount();
	expect(pairing$.observed).toBe(false);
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

it("does not cancel a new attempt started as the dialog is removed", async () => {
	const { pairing$, config } = setup();
	const previous = vi.fn();
	const next = vi.fn();
	const StartNext = () => {
		useLayoutEffect(() => {
			pairing$.next({ status: "connecting", cancel: next });
		}, []);
		return null;
	};
	const { rerender } = render(
		<KheopskitProvider config={config}>
			<WalletConnectDialog cancelOnUnmount />
		</KheopskitProvider>,
	);
	act(() => {
		pairing$.next({ status: "connecting", cancel: previous });
		rerender(
			<KheopskitProvider config={config}>
				<StartNext />
			</KheopskitProvider>,
		);
	});
	await Promise.resolve();
	expect(previous).toHaveBeenCalledOnce();
	expect(next).not.toHaveBeenCalled();
});
