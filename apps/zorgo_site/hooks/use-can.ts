"use client";

import { AuthStore } from "@zorgo/universal/store/AuthStore";
import {
	can,
	canPage,
	type ActionCapability,
	type PageCapability,
} from "@zorgo/universal/capabilities";

/**
 * Gate UI on the same capability ids the server enforces. Both return a checker
 * rather than a boolean so one call covers a list of ids.
 *
 * An action names the franchise it happens at, because that franchise's role is
 * what answers it — a control shown on the strength of a role held elsewhere is
 * a control the endpoint behind it refuses:
 *
 *   const can = useCan();
 *   {can("orders.refund", order.franchise_id) && <RefundButton />}
 *
 * A page gate is the union over every franchise, matching middleware:
 *
 *   const canPage = useCanPage();
 *   {canPage("ztech.page.orders") && <OrdersTab />}
 *
 * This is presentation only — hiding a control is not a lock. The endpoint
 * behind it must carry its own `requireAccess` guard.
 */
export function useCan() {
	const access = AuthStore((s) => s.access);
	return (capability: ActionCapability, franchiseId: number | null) =>
		can(access, capability, franchiseId);
}

export function useCanPage() {
	const access = AuthStore((s) => s.access);
	return (page: PageCapability) => canPage(access, page);
}
