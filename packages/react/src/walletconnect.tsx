import type { WalletConnectPairing } from "@kheopskit/core";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useWallets } from "./useWallets";

const QR = lazy(async () => ({
	default: (await import("qrcode.react")).QRCodeSVG,
}));

const messages = {
	expired: "This code has expired.",
	rejected: "Connection declined in your wallet.",
	unsupported: "No supported account was approved. Try another wallet.",
	unavailable:
		"Couldn’t reach WalletConnect. Check your connection and try again.",
};

const styles = `
.kheopskit-wc {
	color-scheme:light dark; color:var(--kk-wc-text, CanvasText);
	background:var(--kk-wc-background,Canvas); border:1px solid color-mix(in srgb,currentColor 15%,transparent);
	width:min(92vw,22rem); max-height:92dvh; overflow:auto; box-sizing:border-box;
	margin:auto; padding:1.5rem; border-radius:1rem; text-align:center; pointer-events:auto;
	font:normal .9rem/1.45 system-ui,sans-serif;
}
.kheopskit-wc::backdrop { background:rgb(0 0 0 / 65%) }
.kheopskit-wc section { display:flex; flex-direction:column; gap:1rem }
.kheopskit-wc h2 { font-size:1.25rem; font-weight:600; letter-spacing:-.02em; margin:0 }
.kheopskit-wc p { margin:0 }
.kheopskit-wc svg { width:min(100%,16rem); height:auto; margin:auto; border-radius:.75rem }
.kheopskit-wc :is(button,a) {
	display:block; box-sizing:border-box; border-radius:.5rem; cursor:pointer; padding:.625rem;
	background:none; color:inherit; font:inherit; font-weight:500; text-decoration:none;
	border:1px solid color-mix(in srgb,currentColor 22%,transparent)
}
.kheopskit-wc :is(button,a):hover { background:color-mix(in srgb,currentColor 10%,transparent) }
.kheopskit-wc :is(button,a):focus-visible { outline:2px solid currentColor; outline-offset:2px }
.kheopskit-wc button:last-child { border-color:transparent }
.kheopskit-wc a, .kheopskit-wc .touch { display:none }
@media (pointer:coarse) {
	.kheopskit-wc .scan { display:none }
	.kheopskit-wc .touch { display:inline }
	.kheopskit-wc a { display:block; background:var(--kk-wc-accent,#165bcc); color:white }
}
`;

const PairingLink = ({ uri }: { uri: string }) => {
	const [label, setLabel] = useState("Copy link");
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(uri);
			setLabel("Copied");
		} catch {
			setLabel("Copy failed");
		}
	};
	return (
		<>
			<p>
				<span className="scan">Scan this code with your mobile wallet.</span>
				<span className="touch">
					Open your wallet or paste the link into its WalletConnect scanner.
				</span>
			</p>
			<Suspense fallback={<p>Preparing code…</p>}>
				<QR
					value={uri}
					size={256}
					marginSize={4}
					title="WalletConnect pairing code"
				/>
			</Suspense>
			<p role="status">Waiting for approval</p>
			<a href={uri}>Open wallet</a>
			<button type="button" onClick={copy} aria-live="polite">
				{label}
			</button>
		</>
	);
};

export const WalletConnectDialog = ({
	className = "",
}: {
	className?: string;
}) => {
	const source = useWallets().config.walletConnect?.pairing$;
	const [pairing, setPairing] = useState<WalletConnectPairing | null>(null);
	const dialog = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		if (!source) {
			setPairing(null);
			return;
		}
		const sub = source.subscribe(setPairing);
		return () => sub.unsubscribe();
	}, [source]);
	useEffect(() => {
		const element = dialog.current;
		if (pairing && !element?.open) element?.showModal();
		else if (!pairing && element?.open) element.close();
	}, [pairing]);
	if (!source) return null;
	return (
		<dialog
			ref={dialog}
			aria-label="WalletConnect"
			className={`kheopskit-wc ${className}`}
			onCancel={() => pairing?.cancel()}
		>
			{pairing && (
				<section>
					<style>{styles}</style>
					<h2>WalletConnect</h2>
					{pairing.status === "error" ? (
						<>
							<p role="alert">{messages[pairing.reason]}</p>
							<button type="button" onClick={pairing.retry}>
								{pairing.reason === "expired" ? "New code" : "Try again"}
							</button>
						</>
					) : pairing.status === "pending" ? (
						<PairingLink key={pairing.uri} uri={pairing.uri} />
					) : (
						<p role="status">Contacting WalletConnect…</p>
					)}
					<button type="button" onClick={pairing.cancel}>
						Cancel
					</button>
				</section>
			)}
		</dialog>
	);
};
