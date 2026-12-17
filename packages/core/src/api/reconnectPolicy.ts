import {
	distinctUntilChanged,
	map,
	type Observable,
	scan,
	switchMap,
	take,
} from "rxjs";
import { arraysEqual } from "../utils/arraysEqual";
import type { WalletId } from "../utils/WalletId";
import type { KheopskitStore } from "./store";
import type { BaseWallet, KheopskitConfig } from "./types";

export const createReconnectPolicy = () => {
	const settledWalletIds = new Set<string>();

	const attempt = async (
		walletId: string,
		connect: () => Promise<unknown>,
	): Promise<void> => {
		if (settledWalletIds.has(walletId)) return;
		settledWalletIds.add(walletId);
		await connect();
	};

	const settle = (walletId: string) => {
		settledWalletIds.add(walletId);
	};

	return { attempt, settle };
};

// Shared by the first-frame snapshot and the live attempt: both must evaluate
// `autoReconnect` identically or the server and client markup diverge.
export const reconnectAccepts = (
	autoReconnect: KheopskitConfig["autoReconnect"],
	wallet: BaseWallet,
): boolean =>
	typeof autoReconnect === "function" ? autoReconnect(wallet) : autoReconnect;

// Wallets remembered at subscribe and never forgotten since: a connect during
// the session never adds a reconnect, and a forget cancels one for good.
export const reconnectCandidates$ = (
	store: KheopskitStore,
): Observable<WalletId[]> => {
	const remembered$ = store.observable.pipe(map((s) => s.remembered ?? []));
	return remembered$.pipe(
		take(1),
		switchMap((initial) =>
			remembered$.pipe(
				scan(
					(remaining, current) =>
						remaining.filter((id) => current.includes(id)),
					initial,
				),
			),
		),
		distinctUntilChanged<WalletId[]>(arraysEqual),
	);
};
