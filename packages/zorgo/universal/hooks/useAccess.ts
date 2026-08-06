"use client";
import { useMemo } from "react";
import { AuthStore } from "../store/AuthStore";
import LocationStore from "../store/LocationStore";
import {
	authorize,
	canGrant,
	isPageCapability,
	type Capability,
	type InviteGrant,
} from "../capabilities";

/**
 * The caller, their access, and the tenant they are currently in — everything a UI
 * permission question needs, from the two stores that already hold it.
 *
 * UI only. These answers hide controls; they do not protect anything. Every gated
 * endpoint runs the same predicates on the server, which is what actually enforces.
 */
export function useAccess() {
	const user = AuthStore((state) => state.user);
	const access = AuthStore((state) => state.access);
	const franchiseId = LocationStore((state) => state.franchiseId);
	const locationId = LocationStore((state) => state.selectedLocation?.location_id);

	return useMemo(() => {
		// Portal users reach the portal tenant, franchise users reach their franchise, and
		// `authorize` ORs the two — so stating both is what lets one hook serve ztech and
		// the dev portal without either app passing a flag.
		const scope = {
			franchiseId: franchiseId ?? null,
			portal: access.portalRole != null,
		};
		return {
			user,
			access,
			franchiseId,
			locationId,
			portalRole: access.portalRole ?? null,
			role: franchiseId == null ? undefined : access.franchises?.[franchiseId]?.role,
			/**
			 * Pages are tenant-independent by design — `authorize`'s page overload rejects a
			 * tenant outright — while actions apply to whichever tenant is currently open.
			 * Branching here is what lets callers ask both with one signature.
			 */
			can: (capability: Capability) =>
				isPageCapability(capability)
					? authorize(access, { capability })
					: authorize(access, { ...scope, capability }),
			/** "Could I hand out this grant?" — the rank ceiling the invite endpoint enforces. */
			canGrant: (grant: InviteGrant) => canGrant(access, grant),
		};
	}, [user, access, franchiseId, locationId]);
}
