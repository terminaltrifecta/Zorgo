import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { requireAccess, requireAccessExpress, verifyGatewayAuth } from "./gatewayAuth";
import { authorize } from "../universal/capabilities";
import type { Access } from "../universal/capabilities";

const SECRET = "test-gateway-secret";

const AUTH: Access = {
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

	// A signature's byte length is not its character length. These have to deny
	// rather than throw past the caller, which would surface as a 500.
	it("rejects a right-length signature that is not hex", () => {
		const { ctx, sig } = sign(AUTH);
		expect(verifyGatewayAuth(ctx, `é${sig.slice(1)}`, SECRET)).toBeNull();
		expect(verifyGatewayAuth(ctx, "z".repeat(sig.length), SECRET)).toBeNull();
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
	// no other option. authorize() indexes it with a number, so the round-trip is
	// the thing that has to hold, not the key type at either end.
	it("carries the per-franchise map across the wire, numeric lookup intact", () => {
		const { ctx, sig } = sign(AUTH);

		const parsed = verifyGatewayAuth(ctx, sig, SECRET) ?? undefined;
		expect(parsed?.franchises?.[1]).toEqual({ role: "owner" });
		expect(authorize(parsed, { capability: "orders.refund", franchiseId: 1 })).toBe(true);
		expect(authorize(parsed, { capability: "orders.refund", franchiseId: 2 })).toBe(false);
	});

	it("rejects a map carrying a role that is not a franchise role", () => {
		const { ctx, sig } = sign({ ...AUTH, franchises: { 1: { role: "admin" } } });
		expect(verifyGatewayAuth(ctx, sig, SECRET)).toBeNull();
	});
});

describe("requireAccess", () => {
	const run = (auth: unknown, options: Parameters<typeof requireAccess>[0]) => {
		let forbidden = false;
		let passed = false;
		const c = {
			get: () => auth,
			json: (_b: unknown, _s: 403) => {
				forbidden = true;
				return {} as Response;
			},
		} as never;
		return requireAccess(options)(c, async () => {
			passed = true;
		}).then(() => ({ forbidden, passed }));
	};

	const runCapability = (auth: unknown) =>
		run(auth, { capability: "orders.modify", franchiseOf: () => 1 });
	const runTenant = (auth: unknown, franchiseOf: () => number | null, portal?: boolean) =>
		run(auth, { franchiseOf, portal });

	const at = (role: string) => ({ franchiseIds: [1], franchises: { 1: { role } } });

	it("403s a role that lacks the capability", async () => {
		expect(await runCapability(at("staff"))).toEqual({ forbidden: true, passed: false });
	});

	it("passes a role that has it", async () => {
		expect(await runCapability(at("manager"))).toEqual({ forbidden: false, passed: true });
	});

	it("lets device tokens through — they predate capabilities", async () => {
		expect(await runCapability({ type: "device", franchiseIds: [1] })).toEqual({
			forbidden: false,
			passed: true,
		});
	});

	it("403s an absent auth context", async () => {
		expect(await runCapability(undefined)).toEqual({ forbidden: true, passed: false });
	});

	it("passes a caller who belongs to the resource's franchise", async () => {
		expect(await runTenant({ franchiseIds: [1, 2] }, () => 2)).toEqual({
			forbidden: false,
			passed: true,
		});
	});

	it("403s a caller who does not", async () => {
		expect(await runTenant({ franchiseIds: [1] }, () => 2)).toEqual({
			forbidden: true,
			passed: false,
		});
	});

	it("403s when the franchise cannot be resolved — fails closed", async () => {
		expect(await runTenant({ franchiseIds: [1] }, () => null)).toEqual({
			forbidden: true,
			passed: false,
		});
	});

	it("holds device tokens to the tenant check even though they skip capabilities", async () => {
		expect(await runTenant({ type: "device", franchiseIds: [1] }, () => 2)).toEqual({
			forbidden: true,
			passed: false,
		});
	});

	// The whole model, end to end: one token, one route, two franchises, two
	// answers. Without this the per-franchise map is a thing nothing consults.
	it("judges the capability by the franchise franchiseOf resolved", async () => {
		const mixed = {
			type: "dashboard",
			franchiseIds: [1, 2],
			franchises: { 1: { role: "owner" }, 2: { role: "staff" } },
		};
		const atFranchise = (franchiseId: number) =>
			run(mixed, { capability: "orders.refund", franchiseOf: () => franchiseId });

		expect(await atFranchise(1)).toEqual({ forbidden: false, passed: true });
		expect(await atFranchise(2)).toEqual({ forbidden: true, passed: false });
	});

	it("403s a rep unless the route opts in", async () => {
		expect(await runTenant({ franchiseIds: [], portalRole: "rep" }, () => 2)).toEqual({
			forbidden: true,
			passed: false,
		});
		expect(await runTenant({ franchiseIds: [], portalRole: "rep" }, () => 2, true)).toEqual({
			forbidden: false,
			passed: true,
		});
	});

	// Both halves have to yield, not just the tenant one: admin's wildcard is what
	// carries the capability check on a franchise it holds no role at.
	it("passes admin through an unopted route, capability and all", async () => {
		expect(await runCapability({ type: "dashboard", franchiseIds: [], portalRole: "admin" })).toEqual({
			forbidden: false,
			passed: true,
		});
	});
});

describe("requireAccessExpress", () => {
	// franchise 1, where AUTH is owner. Franchise 2 is the same token at a
	// franchise it only staffs, which is the case the express twin must not lose.
	async function run(auth: Access | undefined, franchiseId = 1) {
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
