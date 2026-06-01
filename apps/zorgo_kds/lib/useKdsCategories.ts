'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@zorgo/universal/utils/supabase';
import { resolveKdsFranchiseId } from './resolveKdsFranchiseId';

export interface KdsCategory {
	category_id: number;
	name: string;
}

export function useKdsCategories(locationId?: number): {
	categories: KdsCategory[];
	loading: boolean;
} {
	const [categories, setCategories] = useState<KdsCategory[]>([]);
	const [loading, setLoading] = useState(false);

	useEffect(() => {
		if (!locationId) {
			setCategories([]);
			setLoading(false);
			return;
		}

		let cancelled = false;
		setLoading(true);

		(async () => {
			try {
				const franchiseId = await resolveKdsFranchiseId(locationId);
				if (cancelled || !franchiseId) {
					if (!cancelled) setCategories([]);
					return;
				}

				const { data, error } = await supabase
					.from('categories')
					.select('category_id, name')
					.eq('franchise_id', franchiseId)
					.order('name');

				if (cancelled) return;
				if (error) {
					console.warn('[KDS] categories load failed:', error.message);
					setCategories([]);
					return;
				}

				setCategories((data ?? []).filter((c) => c.category_id > 0));
			} catch (err) {
				if (!cancelled) {
					console.warn('[KDS] categories load failed:', err);
					setCategories([]);
				}
			} finally {
				if (!cancelled) setLoading(false);
			}
		})();

		return () => {
			cancelled = true;
		};
	}, [locationId]);

	return { categories, loading };
}
