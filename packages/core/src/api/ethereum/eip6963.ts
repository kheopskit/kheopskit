import { Observable, shareReplay } from "rxjs";
import type { EIP1193Provider } from "viem";

export type EIP6963ProviderDetail = {
	info: {
		uuid: string;
		name: string;
		icon: string;
		rdns: string;
	};
	provider: EIP1193Provider;
};

/**
 * The wallets that announced themselves through EIP-6963, in announcement
 * order. Emits an empty list on the server.
 */
export const announcedProviders$ = new Observable<EIP6963ProviderDetail[]>(
	(subscriber) => {
		if (typeof window === "undefined") {
			subscriber.next([]);
			return;
		}

		let providers: EIP6963ProviderDetail[] = [];
		let requesting = true;

		const onAnnounce = (event: Event) => {
			const { detail } = event as CustomEvent<EIP6963ProviderDetail>;
			if (providers.some(({ info }) => info.uuid === detail.info.uuid)) return;
			providers = [...providers, detail];
			if (!requesting) subscriber.next(providers);
		};

		// Wallets already on the page answer while the request is dispatched.
		window.addEventListener("eip6963:announceProvider", onAnnounce);
		window.dispatchEvent(new CustomEvent("eip6963:requestProvider"));
		requesting = false;
		subscriber.next(providers);

		return () =>
			window.removeEventListener("eip6963:announceProvider", onAnnounce);
	},
).pipe(shareReplay({ refCount: true, bufferSize: 1 }));
