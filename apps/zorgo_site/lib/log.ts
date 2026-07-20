import { createLog } from "@zorgo/universal/log";
import WebsiteCoreStore from "@zorgo/universal/store/WebsiteCoreStore";

export const log = createLog({
	source: "zorgo_site",
	dev: process.env.NODE_ENV === "development",
	getContext: () => ({
		session_id: WebsiteCoreStore.getState().sessionId,
	}),
});
