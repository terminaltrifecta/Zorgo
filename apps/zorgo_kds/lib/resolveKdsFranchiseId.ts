import { supabase } from '@zorgo/universal/utils/supabase';

/** Resolve franchise for a KDS device — permissions first (device auth), locations as fallback. */
export async function resolveKdsFranchiseId(locationId: number): Promise<number | null> {
	const { data: auth } = await supabase.auth.getSession();
	const userId = auth.session?.user?.id;

	if (userId) {
		const { data: locationPerm } = await supabase
			.from('permissions')
			.select('franchise_id')
			.eq('user_id', userId)
			.eq('location_id', locationId)
			.maybeSingle();

		if (locationPerm?.franchise_id) return locationPerm.franchise_id;

		const { data: perms } = await supabase
			.from('permissions')
			.select('franchise_id')
			.eq('user_id', userId);

		const fromAny = perms?.find((row) => row.franchise_id != null);
		if (fromAny?.franchise_id) return fromAny.franchise_id;
	}

	const { data: location } = await supabase
		.from('locations')
		.select('franchise_id')
		.eq('location_id', locationId)
		.maybeSingle();

	return location?.franchise_id ?? null;
}
