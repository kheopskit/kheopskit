import { isEqual } from "lodash-es";
import {
	distinctUntilChanged,
	map,
	type Observable,
	scan,
	switchMap,
	take,
} from "rxjs";
import type { WalletId } from "../utils/WalletId";
import type { KheopskitStore } from "./store";
import type { BaseWallet, KheopskitConfig } from "./types";

// One attempt per wallet: wallets$ re-emits on every other wallet's change, and
// retrying a wallet that answered with an error would show it connecting again.
export const createReconnectPolicy = () => {
	const ended = new Set<string>();

	const attempt = async (
		walletId: string,
		connect: () => Promise<unknown>,
	): Promise<void> => {
		if (ended.has(walletId)) return;
		ended.add(walletId);
		await connect();
	};

	const settle = (walletId: string) => {
		ended.add(walletId);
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
		distinctUntilChanged<WalletId[]>(isEqual),
	);
};
