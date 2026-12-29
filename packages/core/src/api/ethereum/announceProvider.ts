import type { EIP6963ProviderDetail } from "./eip6963";

/**
 * Test helper: announces a fake wallet now and on every later request, until
 * the returned function is called.
 */
export const announceProvider = (
	detail: Pick<EIP6963ProviderDetail, "info"> & { provider: unknown },
): (() => void) => {
	const announce = () =>
		window.dispatchEvent(
			new CustomEvent("eip6963:announceProvider", { detail }),
		);
	announce();
	window.addEventListener("eip6963:requestProvider", announce);
	return () => window.removeEventListener("eip6963:requestProvider", announce);
};
