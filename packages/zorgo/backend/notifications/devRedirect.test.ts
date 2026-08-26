import { afterEach, describe, expect, it } from "vitest";
import { redirectEmailRecipients, smsAllowed } from "./devRedirect";

const set = (value: string | undefined) => {
	if (value === undefined) delete process.env.DEV_NOTIFICATION_EMAIL;
	else process.env.DEV_NOTIFICATION_EMAIL = value;
};

afterEach(() => set(undefined));

describe("redirectEmailRecipients", () => {
	it("passes real recipients through in production, where the var is unset", () => {
		set(undefined);
		expect(redirectEmailRecipients(["paul@gozestia.com", "steve@gozestia.com"]))
			.toEqual(["paul@gozestia.com", "steve@gozestia.com"]);
	});

	it("collapses every recipient to the dev address", () => {
		set("dev@example.com");
		expect(redirectEmailRecipients(["paul@gozestia.com", "steve@gozestia.com"]))
			.toEqual(["dev@example.com"]);
	});

	// "nobody was going to be mailed" must not become "mail the dev" — an empty
	// recipient list is how callers signal there is nothing to send.
	it("keeps an empty recipient list empty", () => {
		set("dev@example.com");
		expect(redirectEmailRecipients([])).toEqual([]);
	});

	it("treats a blank var as unset rather than redirecting to nowhere", () => {
		set("   ");
		expect(redirectEmailRecipients(["paul@gozestia.com"])).toEqual(["paul@gozestia.com"]);
	});
});

describe("smsAllowed", () => {
	it("allows SMS in production", () => {
		set(undefined);
		expect(smsAllowed()).toBe(true);
	});

	// There is no safe redirect for a text, so a dev box sends none at all.
	it("blocks SMS whenever a dev redirect is configured", () => {
		set("dev@example.com");
		expect(smsAllowed()).toBe(false);
	});
});
