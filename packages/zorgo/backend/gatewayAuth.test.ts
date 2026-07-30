import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { requireAccessExpress, verifyGatewayAuth } from "./gatewayAuth";
import { can } from "../universal/capabilities";
import type { AuthContext } from "../universal/capabilities";

const SECRET = "test-gateway-secret";

const AUTH: AuthContext = {
	type: "dashboard",
	userId: "user-1",
	franchiseIds: [1, 2],
	locationIds: [10],
	franchises: { 1: { role: "owner" }, 2: { role: "staff" } },
};

function sign(auth: unknown, secret = SECRET) {
	const ctx = Buffer.from(JSON.stringify(auth)).toString("base64");
	return { ctx, sig: createHmac("sha256", secret).update(ctx).digest("hex") };
}

describe("verifyGatewayAuth", () => {
	it("accepts a context signed with the shared secret", () => {
		const { ctx, sig } = sign(AUTH);
		expect(verifyGatewayAuth(ctx, sig, SECRET)).toEqual(AUTH);
	});

	it("rejects a missing header", () => {
		const { sig } = sign(AUTH);
		expect(verifyGatewayAuth(undefined, sig, SECRET)).toBeNull();
		expect(verifyGatewayAuth("", "", SECRET)).toBeNull();
	});

	it("rejects a context signed with a different secret", () => {
		const { ctx, sig } = sign(AUTH, "not-the-secret");
		expect(verifyGatewayAuth(ctx, sig, SECRET)).toBeNull();
	});

	it("rejects a tampered context under its original signature", () => {
		const { sig } = sign(AUTH);
		const forged = Buffer.from(
			JSON.stringify({ ...AUTH, franchiseIds: [99] }),
		).toString("base64");
		expect(verifyGatewayAuth(forged, sig, SECRET)).toBeNull();
	});

	it("rejects a correctly signed payload that is not an auth context", () => {
		const { ctx, sig } = sign({ franchiseIds: [1] });
		expect(verifyGatewayAuth(ctx, sig, SECRET)).toBeNull();
	});

	// The map is written with number keys and arrives with string ones — JSON has
	// no other option. can() indexes it with a number, so the round-trip is the
	// thing that has to hold, not the key type at either end.
	it("carries the per-franchise map across the wire, numeric lookup intact", () => {
		const { ctx, sig } = sign(AUTH);

		const parsed = verifyGatewayAuth(ctx, sig, SECRET);
		expect(parsed?.franchises?.[1]).toEqual({ role: "owner" });
		expect(can(parsed, "orders.refund", 1)).toBe(true);
		expect(can(parsed, "orders.refund", 2)).toBe(false);
	});

	it("rejects a map carrying a role that is not a franchise role", () => {
		const { ctx, sig } = sign({ ...AUTH, franchises: { 1: { role: "admin" } } });
		expect(verifyGatewayAuth(ctx, sig, SECRET)).toBeNull();
	});
});

describe("requireAccessExpress", () => {
	// franchise 1, where AUTH is owner. Franchise 2 is the same token at a
	// franchise it only staffs, which is the case the express twin must not lose.
	async function run(auth: AuthContext | undefined, franchiseId = 1) {
		const calls: { next: number; status?: number; body?: unknown } = { next: 0 };
		const res = {
			status(code: 403) {
				calls.status = code;
				return {
					json(body: unknown) {
						calls.body = body;
						return body;
					},
				};
			},
		};
		await requireAccessExpress({ capability: "orders.refund", franchiseOf: () => franchiseId })(
			{ auth },
			res,
			() => {
				calls.next += 1;
			},
		);
		return calls;
	}

	it("calls next when the role holds the capability", async () => {
		expect(await run(AUTH)).toEqual({ next: 1 });
	});

	it("403s when it does not", async () => {
		expect(await run(AUTH, 2)).toEqual({ next: 0, status: 403, body: { error: "Forbidden" } });
	});

	it("403s when there is no auth context", async () => {
		expect((await run(undefined)).status).toBe(403);
	});
});
