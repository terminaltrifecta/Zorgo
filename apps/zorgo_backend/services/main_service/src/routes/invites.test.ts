import { describe, expect, it, vi } from "vitest";
import type { Access } from "@zorgo/universal";

// The route imports live Supabase/Resend clients at module scope, and this suite only
// exercises the pure grant check. vi.mock is hoisted above the import below.
vi.mock("../../lib/clients", () => ({ supabase: {}, resend: {} }));

import { canGrant } from "./invites";

const access = (a: Partial<Access>): Access => ({
	franchiseIds: [],
	locationIds: [],
	...a,
});

const admin = access({ portalRole: "admin" });
const rep = access({ portalRole: "rep" });
const owner = access({ franchises: { 1: { role: "owner" } }, franchiseIds: [1] });
const manager = access({ franchises: { 1: { role: "manager" } }, franchiseIds: [1] });
const staff = access({ franchises: { 1: { role: "staff" } }, franchiseIds: [1] });

describe("canGrant", () => {
	it("portal roles are admin-only", () => {
		expect(canGrant(admin, { portal_role: "rep" })).toBe(true);
		expect(canGrant(rep, { portal_role: "rep" })).toBe(false);
		expect(canGrant(owner, { portal_role: "rep" })).toBe(false);
		expect(canGrant(undefined, { portal_role: "admin" })).toBe(false);
	});

	it("needs staff.manage at the franchise being granted", () => {
		expect(canGrant(owner, { franchise_id: 1, role: "staff" })).toBe(true);
		expect(canGrant(manager, { franchise_id: 1, role: "staff" })).toBe(true);
		expect(canGrant(staff, { franchise_id: 1, role: "staff" })).toBe(false);
		// Holding it at franchise 1 says nothing about franchise 2.
		expect(canGrant(owner, { franchise_id: 2, role: "staff" })).toBe(false);
	});

	it("nobody grants above their own rank", () => {
		expect(canGrant(manager, { franchise_id: 1, role: "owner" })).toBe(false);
		expect(canGrant(manager, { franchise_id: 1, role: "manager" })).toBe(true);
		expect(canGrant(owner, { franchise_id: 1, role: "owner" })).toBe(true);
	});

	it("portal admins grant franchise roles without holding one", () => {
		expect(canGrant(admin, { franchise_id: 9, role: "owner" })).toBe(true);
	});

	// DELETE / asks the same question of the role it read off the row: could you have
	// handed this out? Same ceiling both directions, so revoking can't outrank granting.
	it("gates revoking by the role the target already holds", () => {
		expect(canGrant(manager, { franchise_id: 1, role: "owner" })).toBe(false);
		expect(canGrant(manager, { franchise_id: 1, role: "staff" })).toBe(true);
		expect(canGrant(staff, { franchise_id: 1, role: "staff" })).toBe(false);
	});
});
