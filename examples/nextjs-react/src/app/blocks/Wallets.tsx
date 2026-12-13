"use client";

import { type BaseWallet, isWalletConnectWallet } from "@kheopskit/core";
import { WALLET_CONNECT_ICON } from "@kheopskit/core/walletconnect";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { useWallets } from "@/lib/config/playgroundConfig";
import { AppBlock } from "./AppBlock";

const WalletButton = ({
	wallet,
}: {
	wallet: Pick<BaseWallet, "status" | "connect" | "disconnect">;
}) => {
	if (wallet.status === "connected")
		return (
			<Button
				className="max-sm:px-2 sm:w-28"
				onClick={() => wallet.disconnect()}
			>
				Disconnect
			</Button>
		);
	if (wallet.status === "connecting")
		return (
			<Button className="max-sm:px-2 sm:w-28" disabled>
				Connecting…
			</Button>
		);
	return (
		<Button className="max-sm:px-2 sm:w-28" onClick={() => wallet.connect()}>
			Connect
		</Button>
	);
};

export const Wallets = () => {
	const { wallets, accounts, isDiscovering } = useWallets();

	return (
		<AppBlock
			title="Wallets"
			description="Connect a mobile wallet or browser extension"
			codeUrl="https://github.com/kheopskit/kheopskit/blob/main/examples/nextjs-react/src/app/blocks/Wallets.tsx"
		>
			{isDiscovering && (
				<p className="text-sm text-muted-foreground">Looking for wallets…</p>
			)}
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead className="hidden sm:table-cell">Platform</TableHead>
						<TableHead>Wallet</TableHead>
						<TableHead className="hidden sm:table-cell text-right w-px">
							Accounts
						</TableHead>
						<TableHead className="text-right w-px"> </TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{wallets.map((wallet) => (
						<TableRow key={wallet.id}>
							<TableCell className="hidden sm:table-cell">
								{isWalletConnectWallet(wallet)
									? wallet.platforms.join(", ") || "—"
									: wallet.platform}
							</TableCell>
							<TableCell>
								<div className="flex items-center gap-2">
									{wallet.icon || isWalletConnectWallet(wallet) ? (
										<Image
											width={24}
											height={24}
											unoptimized
											src={wallet.icon || WALLET_CONNECT_ICON}
											alt=""
											className="size-6 shrink-0"
											onError={(event) => {
												if (
													isWalletConnectWallet(wallet) &&
													event.currentTarget.src !== WALLET_CONNECT_ICON
												)
													event.currentTarget.src = WALLET_CONNECT_ICON;
											}}
										/>
									) : (
										<span className="size-6 shrink-0" />
									)}
									<div className="min-w-0">
										<div
											className="truncate max-w-[min(33vw,14rem)]"
											title={wallet.name}
										>
											{wallet.name}
										</div>
										{wallet.error && (
											<div className="text-xs text-destructive">
												{wallet.error.message}
											</div>
										)}
									</div>
								</div>
							</TableCell>
							<TableCell className="hidden sm:table-cell text-right">
								{accounts.filter((a) => a.walletId === wallet.id).length}
							</TableCell>
							<TableCell className="text-right max-sm:pl-0">
								<WalletButton wallet={wallet} />
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</AppBlock>
	);
};
