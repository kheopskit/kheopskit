import type {
	WalletConnectPairing,
	WalletConnectPlugin,
} from "@kheopskit/core";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { BehaviorSubject, of } from "rxjs";
import { expect, it, vi } from "vitest";
import { KheopskitProvider } from "./KheopskitProvider";
import { WalletConnectDialog } from "./walletconnect";

it("renders a pending pairing and routes cancel and retry to the current request", async () => {
	const pairing$ = new BehaviorSubject<WalletConnectPairing | null>(null);
	const walletConnect: WalletConnectPlugin = {
		type: "walletconnect",
		metadata: { name: "Demo", url: "", icons: [], description: "" },
		getWallet$: () => of(null),
		pairing$,
	};
	const cancel = vi.fn(() => pairing$.next(null));
	const retry = vi.fn();
	const { container, unmount } = render(
		<KheopskitProvider config={{ walletConnect }}>
			<WalletConnectDialog />
		</KheopskitProvider>,
	);
	const dialog = container.querySelector("dialog");
	if (!dialog) throw Error("No dialog");
	dialog.showModal = () => {
		dialog.open = true;
	};
	dialog.close = () => {
		dialog.open = false;
	};
	expect(screen.queryByRole("dialog")).toBeNull();
	act(() => pairing$.next({ status: "pending", uri: "wc:test@2", cancel }));
	expect(
		screen.getByRole("dialog").querySelector("a")?.getAttribute("href"),
	).toBe("wc:test@2");
	await screen.findByTitle("WalletConnect pairing code");
	fireEvent.click(screen.getByText("Cancel"));
	expect(cancel).toHaveBeenCalledOnce();
	expect(screen.queryByRole("dialog")).toBeNull();
	act(() =>
		pairing$.next({ status: "error", reason: "expired", retry, cancel }),
	);
	fireEvent.click(screen.getByText("New code"));
	expect(retry).toHaveBeenCalledOnce();
	act(() => pairing$.next(null));
	expect(screen.queryByRole("dialog")).toBeNull();
	unmount();
	expect(pairing$.observed).toBe(false);
});
