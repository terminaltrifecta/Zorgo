"use client";

import { AuthStore } from "@zorgo/universal/store/AuthStore";
import { can, type Capability } from "@zorgo/universal/capabilities";

/**
 * Gate UI on the same capability ids the server enforces. Returns a checker
 * rather than a boolean so one call covers a list of capabilities:
 *
 *   const can = useCan();
 *   {can("orders.refund") && <RefundButton />}
 *
 * This is presentation only — hiding a control is not a lock. The endpoint
 * behind it must carry its own `requireCapability` guard.
 */
export function useCan(): (capability: Capability) => boolean {
	const access = AuthStore((s) => s.access);
	return (capability: Capability) => can(access, capability);
}
