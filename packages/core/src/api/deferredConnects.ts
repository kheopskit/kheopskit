import type { WalletId } from "../utils/WalletId";
import { abortedError } from "./errors";

export const createDeferredConnects = () => {
	const waiting = new Map<AbortController, WalletId>();

	const defer = async <T>(
		walletId: WalletId,
		signal: AbortSignal | undefined,
		wait: (signal: AbortSignal) => Promise<T>,
		connect: (value: T, signal: AbortSignal) => Promise<void>,
	): Promise<void> => {
		if (signal?.aborted) throw abortedError(walletId, "connect");
		const controller = new AbortController();
		const abort = () => controller.abort();
		waiting.set(controller, walletId);
		signal?.addEventListener("abort", abort, { once: true });
		try {
			const value = await wait(controller.signal);
			if (controller.signal.aborted) throw abortedError(walletId, "connect");
			return await connect(value, controller.signal);
		} finally {
			waiting.delete(controller);
			signal?.removeEventListener("abort", abort);
		}
	};

	const cancel = (walletId: WalletId) => {
		for (const [controller, id] of waiting)
			if (id === walletId) controller.abort();
	};

	return { defer, cancel };
};
