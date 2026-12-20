import type { WalletConnectPairing } from "@kheopskit/core";
import {
	lazy,
	Suspense,
	useEffect,
	useInsertionEffect,
	useRef,
	useState,
} from "react";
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
	margin:auto; padding:0; border-radius:1rem; text-align:center; pointer-events:auto;
	font:normal .9rem/1.45 system-ui,sans-serif;
}
.kheopskit-wc::backdrop { background:rgb(0 0 0 / 65%) }
.kheopskit-wc section {
	--space:1.5rem; position:relative; display:flex; flex-direction:column; gap:1rem;
	padding:var(--space); box-sizing:border-box;
}
.kheopskit-wc h2 { font-size:1.25rem; font-weight:600; letter-spacing:-.02em; margin:0; outline:none }
.kheopskit-wc p { margin:0 }
.kheopskit-wc .code {
	display:grid; place-items:center; width:min(100%,16rem); aspect-ratio:1; margin-inline:auto;
	background:white; border-radius:.75rem; overflow:hidden;
}
.kheopskit-wc .code svg { display:block; width:100%; height:100% }
.kheopskit-wc .loading::after {
	content:""; width:1.75rem; aspect-ratio:1; border-radius:50%;
	border:3px solid #e2e8f0; border-top-color:var(--kk-wc-accent,#165bcc);
}
@media (prefers-reduced-motion:no-preference) {
	.kheopskit-wc .loading::after { animation:kk-wc-spin .8s linear infinite }
}
@keyframes kk-wc-spin { to { transform:rotate(1turn) } }
.kheopskit-wc .code[role=alert] { background:transparent }
.kheopskit-wc .reserved { visibility:hidden }
.kheopskit-wc :is(button:disabled,a[aria-disabled=true]) { opacity:.5; cursor:default; pointer-events:none }
@media (max-height:680px) {
	.kheopskit-wc section { --space:1rem; gap:.625rem }
}
.kheopskit-wc :is(button,a) {
	display:block; box-sizing:border-box; border-radius:.5rem; cursor:pointer; padding:.625rem;
	background:none; color:inherit; font:inherit; font-weight:500; text-decoration:none;
	border:1px solid color-mix(in srgb,currentColor 22%,transparent)
}
.kheopskit-wc :is(button,a):hover { background:color-mix(in srgb,currentColor 10%,transparent) }
.kheopskit-wc :is(button,a):focus-visible { outline:2px solid currentColor; outline-offset:2px }
.kheopskit-wc button.close {
	position:absolute; top:calc(var(--space) - .375rem); right:.625rem;
	display:grid; place-items:center; width:2.5rem; height:2.5rem;
	padding:0; border:0; border-radius:50%;
}
.kheopskit-wc a, .kheopskit-wc .touch, .kheopskit-wc button.touch { display:none }
@media (pointer:coarse) {
	.kheopskit-wc .scan { display:none }
	.kheopskit-wc .touch { display:inline }
	.kheopskit-wc button.touch { display:block }
	.kheopskit-wc a { display:block; background:var(--kk-wc-accent,#165bcc); color:white }
}
`;

const LoadingCode = () => (
	<div className="code loading" role="status" aria-label="Preparing code" />
);

const PairingContent = ({ pairing }: { pairing: WalletConnectPairing }) => {
	const uri = pairing.status === "pending" ? pairing.uri : undefined;
	const error = pairing.status === "error" ? pairing : undefined;
	const [label, setLabel] = useState("Copy link");
	const copy = async () => {
		if (!uri) return;
		try {
			await navigator.clipboard.writeText(uri);
			setLabel("Copied");
		} catch {
			setLabel("Copy failed");
		}
	};
	return (
		<>
			<p className={error && "reserved"}>
				<span className="scan">Scan this code with your mobile wallet.</span>
				<span className="touch">
					Open your wallet or paste the link into its WalletConnect scanner.
				</span>
			</p>
			{error ? (
				<>
					<div className="code" role="alert">
						{messages[error.reason]}
					</div>
					<button type="button" onClick={error.retry}>
						{error.reason === "expired" ? "New code" : "Try again"}
					</button>
				</>
			) : (
				<>
					{uri ? (
						<Suspense fallback={<LoadingCode />}>
							<div className="code">
								<QR
									value={uri}
									size={256}
									marginSize={4}
									title="WalletConnect pairing code"
								/>
							</div>
						</Suspense>
					) : (
						<LoadingCode />
					)}
					<a href={uri} aria-disabled={!uri}>
						Open wallet
					</a>
				</>
			)}
			<button
				type="button"
				className={error && "touch"}
				disabled={!uri}
				onClick={copy}
				aria-live="polite"
			>
				{label}
			</button>
		</>
	);
};

export const WalletConnectDialog = ({
	className = "",
	cancelOnUnmount = false,
}: {
	className?: string;
	cancelOnUnmount?: boolean;
}) => {
	const source = useWallets().config.walletConnect?.pairing$;
	const [pairing, setPairing] = useState<WalletConnectPairing | null>(null);
	const dialog = useRef<HTMLDialogElement>(null);
	const attempt = useRef<WalletConnectPairing | null>(null);
	const latest = useRef<WalletConnectPairing | null>(null);
	const generation = useRef(0);
	useEffect(() => {
		latest.current = attempt.current = null;
		if (!source) {
			setPairing(null);
			return;
		}
		const sub = source.subscribe((value) => {
			latest.current = value;
			setPairing(value);
			if (dialog.current) {
				attempt.current = value;
				return;
			}
			// Both Suspense and Activity detach the ref. Only Suspense keeps the
			// subscription, so don't adopt a new screen's pairing during a handoff.
			queueMicrotask(() => {
				if (!sub.closed) attempt.current = latest.current;
			});
		});
		return () => sub.unsubscribe();
	}, [source]);
	useInsertionEffect(
		() => () => {
			// Removal can happen before a suspended dialog's deferred update.
			// Snapshot before the next screen's layout effects start.
			attempt.current = latest.current;
		},
		[],
	);
	useEffect(() => {
		const current = ++generation.current;
		if (!cancelOnUnmount) return;
		return () => {
			const pending = attempt.current;
			if (!pending || pending.status === "error") return;
			// Strict Mode replay and prop changes renew the effect in the same commit.
			queueMicrotask(() => {
				if (generation.current === current) pending.cancel();
			});
		};
	}, [cancelOnUnmount]);
	useEffect(() => {
		const element = dialog.current;
		if (!element) return;
		if (!pairing) {
			if (element.open) element.close();
			return;
		}
		if (!element.open) element.showModal();
		const dismissBackdrop = (event: MouseEvent) => {
			if (event.target === element) pairing.cancel();
		};
		element.addEventListener("click", dismissBackdrop);
		return () => element.removeEventListener("click", dismissBackdrop);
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
					<h2 tabIndex={-1}>WalletConnect</h2>
					<button
						className="close"
						type="button"
						aria-label="Close"
						onClick={pairing.cancel}
					>
						<svg
							aria-hidden="true"
							width="20"
							height="20"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
						>
							<path d="M6 6l12 12M18 6 6 18" />
						</svg>
					</button>
					<PairingContent
						key={pairing.status === "pending" ? pairing.uri : pairing.status}
						pairing={pairing}
					/>
				</section>
			)}
		</dialog>
	);
};
