import { expect, test } from "../fixtures";

test("renders the playground without console errors", async ({ page }) => {
	await page.goto("/");

	await expect(
		page.getByRole("heading", { name: /Kheopskit Playground/ }),
	).toBeVisible();

	// All four demo blocks are present (identified by their unique descriptions)
	await expect(
		page.getByText("Connect a mobile wallet or browser extension"),
	).toBeVisible();
	await expect(page.getByText("Lists all connected accounts")).toBeVisible();
	await expect(
		page.getByText("Demo transfer: selected account will send 0 tokens"),
	).toBeVisible();
	await expect(
		page.getByText("Connecting a wallet with Kheopskit makes it available"),
	).toBeVisible();
});

test("discovers the mock wallets", async ({ page }) => {
	await page.goto("/");

	const walletsTable = page
		.getByRole("table")
		.filter({ has: page.getByRole("columnheader", { name: "Accounts" }) });

	const ethRow = walletsTable.getByRole("row", {
		name: /Mock Ethereum Wallet/,
	});
	await expect(ethRow).toBeVisible();
	await expect(ethRow).toContainText("ethereum");
	await expect(ethRow.getByRole("button", { name: "Connect" })).toBeVisible();

	const dotRow = walletsTable.getByRole("row", {
		name: /mock-polkadot-wallet/,
	});
	await expect(dotRow).toBeVisible();
	await expect(dotRow).toContainText("polkadot");
	await expect(dotRow.getByRole("button", { name: "Connect" })).toBeVisible();

	const solRow = walletsTable.getByRole("row", {
		name: /Mock Solana Wallet/,
	});
	await expect(solRow).toBeVisible();
	await expect(solRow).toContainText("solana");
	await expect(solRow.getByRole("button", { name: "Connect" })).toBeVisible();
});

test("keeps each wallet icon beside its vertically centered label", async ({
	page,
}) => {
	await page.goto("/");
	const table = page
		.getByRole("table")
		.filter({ has: page.getByRole("columnheader", { name: "Accounts" }) });
	await expect(
		table.getByRole("row", { name: /Mock Ethereum Wallet/ }),
	).toBeVisible();
	const rows = table.locator("tbody tr");
	for (const row of await rows.all()) {
		const cell = row.locator("td").nth(1);
		const logo = cell.locator("img");
		if (await cell.getByText("mock-polkadot-wallet", { exact: true }).count())
			continue;
		await expect(logo).toBeVisible();
		const alignment = await cell.evaluate((cell) => {
			const logo = cell.querySelector("img")?.getBoundingClientRect();
			const label = cell.querySelector("[title]")?.getBoundingClientRect();
			if (!logo || !label) return null;
			return {
				beside: logo.right <= label.left,
				offset: Math.abs(
					logo.top + logo.height / 2 - label.top - label.height / 2,
				),
			};
		});
		expect(alignment?.beside).toBe(true);
		expect(alignment?.offset).toBeLessThan(2);
	}
});
