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

export type WalletConnectDialogClassNames = {
	content?: string;
	title?: string;
	closeButton?: string;
	closeIcon?: string;
	instructions?: string;
	qrCode?: string;
	loading?: string;
	error?: string;
	action?: string;
	copyButton?: string;
	openWalletButton?: string;
	retryButton?: string;
};

const classes = (...names: (string | undefined | false)[]) =>
	names.filter(Boolean).join(" ") || undefined;

// Existing apps may target the original short names. Only expose those aliases
// when the app hasn't opted into the lower-specificity part styles.
const partClass = (name: string, classNames?: WalletConnectDialogClassNames) =>
	classNames ? `kk-wc-${name}` : `kk-wc-${name} ${name}`;

// Preserve specificity against global resets for existing consumers. When an app
// supplies part classes, let a single class override the injected appearance.
const dialogStyles = (custom: boolean) => {
	const root = custom
		? ":where(.kheopskit-wc-custom)"
		: ".kheopskit-wc-default";
	const dialog = custom ? `dialog${root}` : root;
	const part = (selector: string, tag = "") =>
		custom ? `${tag}:where(${selector})` : selector;
	return `
${dialog} {
	color-scheme:light dark; color:var(--kk-wc-text, CanvasText);
	background:var(--kk-wc-background,Canvas); border:1px solid color-mix(in srgb,currentColor 15%,transparent);
	width:min(92vw,22rem); max-height:92dvh; overflow:auto; box-sizing:border-box;
	margin:auto; padding:0; border-radius:1rem; text-align:center; pointer-events:auto;
	font:normal .9rem/1.45 system-ui,sans-serif;
}
${dialog}::backdrop { background:rgb(0 0 0 / 65%) }
${root} section {
	--space:1.5rem; position:relative; display:flex; flex-direction:column; gap:1rem;
	padding:var(--space); box-sizing:border-box;
}
${root} h2 { font-size:1.25rem; font-weight:600; letter-spacing:-.02em; margin:0; outline:none }
${root} p { margin:0 }
${root} ${part(".kk-wc-code", "div")} {
	display:grid; place-items:center; width:min(100%,16rem); aspect-ratio:1; margin-inline:auto;
	background:white; border-radius:.75rem; overflow:hidden;
}
${root} ${part(".kk-wc-code", "div")} svg { display:block; width:100%; height:100% }
${root} ${part(".kk-wc-loading", "div")}::after {
	content:""; width:1.75rem; aspect-ratio:1; border-radius:50%;
	border:3px solid #e2e8f0; border-top-color:var(--kk-wc-accent,#165bcc);
}
@media (prefers-reduced-motion:no-preference) {
	${root} ${part(".kk-wc-loading", "div")}::after { animation:kk-wc-spin .8s linear infinite }
}
@keyframes kk-wc-spin { to { transform:rotate(1turn) } }
${root} ${part(".kk-wc-code[role=alert]", "div")} { background:transparent }
${root} ${part(".kk-wc-reserved", "p")} { visibility:hidden }
${root} :is(button:disabled,a[aria-disabled=true]) { opacity:.5; cursor:default; pointer-events:none }
@media (max-height:680px) {
	${root} section { --space:1rem; gap:.625rem }
}
${root} :is(button,a) {
	display:block; box-sizing:border-box; border-radius:.5rem; cursor:pointer; padding:.625rem;
	background:none; color:inherit; font:inherit; font-weight:500; text-decoration:none;
	border:1px solid color-mix(in srgb,currentColor 22%,transparent)
}
${root} :is(button,a):focus-visible { outline:2px solid currentColor; outline-offset:2px }
${root} ${part("button.kk-wc-close", "button")} {
	position:absolute; top:calc(var(--space) - .375rem); right:.625rem;
	display:grid; place-items:center; width:2.5rem; height:2.5rem;
	padding:0; border:0; border-radius:50%;
}
/* An action layout class such as flex must not reveal touch-only controls. */
@media not all and (pointer:coarse) {
	.kheopskit-wc a, .kheopskit-wc .kk-wc-touch, .kheopskit-wc button.kk-wc-touch { display:none }
}
@media (pointer:coarse) {
	.kheopskit-wc .kk-wc-scan { display:none }
	${root} ${part(".kk-wc-touch", "span")} { display:inline }
	${root} ${part("button.kk-wc-touch", "button")} { display:block }
	${root} a { display:block; background:var(--kk-wc-accent,#165bcc); color:var(--kk-wc-accent-foreground,white) }
}
${root} :is(button,a)${part(":hover")} { background:color-mix(in srgb,currentColor 10%,transparent) }
`;
};

const defaultStyles = dialogStyles(false);
const customStyles = dialogStyles(true);

const LoadingCode = ({
	classNames,
}: {
	classNames?: WalletConnectDialogClassNames;
}) => (
	<div
		className={classes(
			partClass("code", classNames),
			partClass("loading", classNames),
			classNames?.qrCode,
			classNames?.loading,
		)}
		role="status"
		aria-label="Preparing code"
	/>
);

const PairingContent = ({
	pairing,
	classNames,
}: {
	pairing: WalletConnectPairing;
	classNames?: WalletConnectDialogClassNames;
}) => {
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
			<p
				className={classes(
					error && partClass("reserved", classNames),
					classNames?.instructions,
				)}
			>
				<span className={partClass("scan", classNames)}>
					Scan this code with your mobile wallet.
				</span>
				<span className={partClass("touch", classNames)}>
					Open your wallet or paste the link into its WalletConnect scanner.
				</span>
			</p>
			{error ? (
				<>
					<div
						className={classes(
							partClass("code", classNames),
							classNames?.error,
						)}
						role="alert"
					>
						{messages[error.reason]}
					</div>
					<button
						type="button"
						className={classes(classNames?.action, classNames?.retryButton)}
						onClick={error.retry}
					>
						{error.reason === "expired" ? "New code" : "Try again"}
					</button>
				</>
			) : (
				<>
					{uri ? (
						<Suspense fallback={<LoadingCode classNames={classNames} />}>
							<div
								className={classes(
									partClass("code", classNames),
									classNames?.qrCode,
								)}
							>
								<QR
									value={uri}
									size={256}
									marginSize={4}
									title="WalletConnect pairing code"
								/>
							</div>
						</Suspense>
					) : (
						<LoadingCode classNames={classNames} />
					)}
					<a
						className={classes(
							classNames?.action,
							classNames?.openWalletButton,
						)}
						href={uri}
						aria-disabled={!uri}
					>
						Open wallet
					</a>
				</>
			)}
			<button
				type="button"
				className={classes(
					error && partClass("touch", classNames),
					classNames?.action,
					classNames?.copyButton,
				)}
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
	className,
	classNames,
	cancelOnUnmount = false,
}: {
	className?: string;
	classNames?: WalletConnectDialogClassNames;
	cancelOnUnmount?: boolean;
}) => {
	const source = useWallets().config.walletConnect?.pairing$;
	const [pairing, setPairing] = useState<WalletConnectPairing | null>(null);
	const dialog = useRef<HTMLDialogElement>(null);
	const latest = useRef<WalletConnectPairing | null>(null);
	const generation = useRef(0);
	useEffect(() => {
		if (!source) {
			setPairing(null);
			return;
		}
		const sub = source.subscribe((value) => {
			latest.current = value;
			setPairing(value);
		});
		return () => {
			sub.unsubscribe();
			latest.current = null;
		};
	}, [source]);
	// Capture the outgoing attempt before the next screen's layout effects.
	// Hiding an Activity disconnects passive effects without removing the dialog.
	useInsertionEffect(() => {
		const current = ++generation.current;
		if (!cancelOnUnmount) return;
		return () => {
			const pending = latest.current;
			if (!pending || pending.status === "error") return;
			// Defer subscriber updates past the commit and skip prop changes.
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
		// A drag can click the common ancestor, and touch clicks can report
		// the press coordinates. Check both endpoints before accepting the click.
		const onBackdrop = (event: PointerEvent) => {
			if (event.target !== element) return false;
			const { left, right, top, bottom } = element.getBoundingClientRect();
			return (
				event.clientX < left ||
				event.clientX >= right ||
				event.clientY < top ||
				event.clientY >= bottom
			);
		};
		let backdropPointer: number | undefined;
		let backdropClick = false;
		const onPointerDown = (event: PointerEvent) => {
			backdropClick = false;
			backdropPointer =
				event.button === 0 && onBackdrop(event) ? event.pointerId : undefined;
		};
		const onPointerUp = (event: PointerEvent) => {
			backdropClick = event.pointerId === backdropPointer && onBackdrop(event);
			backdropPointer = undefined;
		};
		const dismissBackdrop = (event: MouseEvent) => {
			if (backdropClick && event.target === element) pairing.cancel();
			backdropClick = false;
		};
		element.addEventListener("pointerdown", onPointerDown);
		element.addEventListener("pointerup", onPointerUp);
		element.addEventListener("click", dismissBackdrop);
		return () => {
			element.removeEventListener("pointerdown", onPointerDown);
			element.removeEventListener("pointerup", onPointerUp);
			element.removeEventListener("click", dismissBackdrop);
		};
	}, [pairing]);
	if (!source) return null;
	return (
		<dialog
			ref={dialog}
			aria-label="WalletConnect"
			className={classes(
				"kheopskit-wc",
				classNames ? "kheopskit-wc-custom" : "kheopskit-wc-default",
				className,
			)}
			data-state={
				pairing?.status === "connecting" ? "loading" : pairing?.status
			}
			onCancel={() => pairing?.cancel()}
		>
			{pairing && (
				<section className={classNames?.content}>
					<style>{classNames ? customStyles : defaultStyles}</style>
					<h2 className={classNames?.title} tabIndex={-1}>
						WalletConnect
					</h2>
					<button
						className={classes(
							partClass("close", classNames),
							classNames?.closeButton,
						)}
						type="button"
						aria-label="Close"
						onClick={pairing.cancel}
					>
						<svg
							className={classNames?.closeIcon}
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
						classNames={classNames}
					/>
				</section>
			)}
		</dialog>
	);
};
