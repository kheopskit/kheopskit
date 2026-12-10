const statusWords = {
	none: "Disconnected",
	failed: "Disconnected with an error",
	connecting: "Connecting",
	connected: "Connected",
	disconnecting: "Disconnecting",
};

export const title = "One injected wallet: connect, disconnect, auto-reconnect";

export const state = ({ s }) => {
	if (!s.live)
		return `No kheopskit$ subscriber, ${s.remembered ? "remembered" : "forgotten"}`;
	const parts = [
		statusWords[s.status],
		s.remembered ? "remembered" : "forgotten",
	];
	if (!s.present)
		parts.push(
			s.hydrating
				? "extension missing, placeholder shown"
				: "extension missing",
		);
	if (s.quiet) parts.push("after your disconnect() resolved");
	return parts.join(", ");
};

export const group = ({ s }) =>
	s.live ? statusWords[s.status] : "No subscriber";

export const colors = {
	"No subscriber": "tan",
	Disconnected: "blue",
	"Disconnected with an error": "pink",
	Connecting: "yellow",
	Connected: "teal",
	Disconnecting: "purple",
};

const settledPromise = (from, to) => {
	if (!from.s.quiet && to.s.quiet) return "your disconnect() resolves";
	if (from.s.status !== to.s.status && to.s.status === "connecting")
		return "a connect() that was waiting starts connecting";
	if (from.s.remembered && !to.s.remembered)
		return "auto-reconnect forgets the wallet the user refused";
	return "a pending promise settles";
};

export const step = (action, from, to) => {
	switch (action) {
		case "AutoReconnect":
			return "auto-reconnect calls connect()";
		case "UserConnect":
			return "you call connect()";
		case "UserDisconnect":
			return "you call disconnect()";
		case "UserAbort":
			return "your connect() signal aborts";
		case "ObserverConnects":
			return "a store subscriber calls connect()";
		case "ObserverDisconnects":
			return "a store subscriber calls disconnect()";
		case "ResumeAfterStoreWrite":
			return "the call paused on a store write goes on";
		case "PlatformGrants":
			return "the extension grants the connect";
		case "PlatformRefuses":
			return "the extension refuses the connect";
		case "PlatformDisconnects":
			return "the extension disconnects";
		case "PlatformRefusesDisconnect":
			return "the extension refuses the disconnect";
		case "Microtask":
			return settledPromise(from, to);
		case "ExtensionLeaves":
			return "the extension leaves the registry";
		case "ExtensionJoins":
			return "the extension injects";
		case "HydrationEnds":
			return "hydration ends";
		case "RunEnds":
			return "the last subscriber unsubscribes";
		case "RunStarts":
			return "a subscriber subscribes (page load)";
		default:
			return action;
	}
};
