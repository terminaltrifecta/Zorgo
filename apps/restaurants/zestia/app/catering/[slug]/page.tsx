"use client";
import { cateringInfo, CateringInfo } from "@/lib/catering"
import type { Metadata } from "next"

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	CateringPreflightModal,
	ItemCustomizationView,
	isCateringFulfillmentComplete,
	isLocationOrderingBlockedAt,
	SCHEDULED_TIME_REQUESTED_MIN_UNIX_SECONDS,
	useCart,
	useGetCateringMenu,
	useLocation,
	type FranchiseCateringConfig,
	type FranchiseDeliveryConfig,
	type MenuItem,
	type OrderItem,
} from "@zorgo-website-core";
import { CartStore, LocationStore } from "@zorgo/universal/store";
import { supabase } from "@zorgo/universal/utils/supabase";
import { menuItemNameToSlug } from "@zorgo";
import { notFound, useRouter } from "next/navigation";

export default function CateringItemPage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = use(params);
	const { items } = useGetCateringMenu();
	const { locations, loadLocations, franchiseId } = useLocation(false);
	const { addItem } = useCart();
	const router = useRouter();

	const [preflightOpen, setPreflightOpen] = useState(false);
	const pendingItemRef = useRef<OrderItem | null>(null);
	const [cateringCfg, setCateringCfg] = useState<FranchiseCateringConfig | null>(null);
	const [deliveryCfg, setDeliveryCfg] = useState<FranchiseDeliveryConfig | null>(null);

	useEffect(() => {
		if (franchiseId == null) {
			setCateringCfg(null);
			setDeliveryCfg(null);
			return;
		}
		let cancelled = false;
		void (async () => {
			const [cRes, dRes] = await Promise.all([
				supabase
					.from("franchise_catering_config")
					.select(
						"minimum_notice_hours, minimum_people_required, minimum_price, does_cater",
					)
					.eq("franchise_id", franchiseId)
					.maybeSingle(),
				supabase
					.from("franchise_delivery_config")
					.select(
						"does_deliver, delivery_fee, max_delivery_radius_miles, dollars_per_mile",
					)
					.eq("franchise_id", franchiseId)
					.maybeSingle(),
			]);
			if (cancelled) return;
			setCateringCfg(cRes.error ? null : (cRes.data as FranchiseCateringConfig));
			setDeliveryCfg(dRes.error ? null : (dRes.data as FranchiseDeliveryConfig));
		})();
		return () => {
			cancelled = true;
		};
	}, [franchiseId]);

	const allowsDelivery = deliveryCfg?.does_deliver !== false;

	const franchiseLocationIds = useMemo(
		() => locations.map((l) => l.location_id),
		[locations],
	);

	useEffect(() => {
		if (locations.length === 0) {
			void loadLocations();
		}
	}, [locations.length, loadLocations]);

	const item = items.find(
		(entry: MenuItem) => menuItemNameToSlug(entry.name) === slug,
	);

	const beforeAddToCart = useCallback(
		(orderItem: OrderItem) => {
			const order = CartStore.getState().workingOrder;
			if (
				!isCateringFulfillmentComplete(
					order,
					franchiseLocationIds,
					cateringCfg?.minimum_notice_hours,
				)
			) {
				pendingItemRef.current = orderItem;
				setPreflightOpen(true);
				return false;
			}
			if (
				order.time_requested != null &&
				order.time_requested >= SCHEDULED_TIME_REQUESTED_MIN_UNIX_SECONDS
			) {
				const at = new Date(order.time_requested * 1000);
				const loc =
					locations.find((l) => l.location_id === order.location_id) ?? null;
				const closures = LocationStore.getState().locationClosures;
				if (
					loc &&
					isLocationOrderingBlockedAt(at, loc, closures, { kind: "catering" })
				) {
					pendingItemRef.current = orderItem;
					setPreflightOpen(true);
					return false;
				}
			}
		},
		[franchiseLocationIds, locations, cateringCfg?.minimum_notice_hours],
	);

	const handlePreflightClose = useCallback(() => {
		setPreflightOpen(false);
		pendingItemRef.current = null;
	}, []);

	const handlePreflightSaved = useCallback(() => {
		setPreflightOpen(false);
		const pending = pendingItemRef.current;
		pendingItemRef.current = null;
		if (!pending) return;
		const order = CartStore.getState().workingOrder;
		if (
			!isCateringFulfillmentComplete(
				order,
				franchiseLocationIds,
				cateringCfg?.minimum_notice_hours,
			)
		) {
			return;
		}
		if (
			order.time_requested != null &&
			order.time_requested >= SCHEDULED_TIME_REQUESTED_MIN_UNIX_SECONDS
		) {
			const at = new Date(order.time_requested * 1000);
			const loc =
				locations.find((l) => l.location_id === order.location_id) ?? null;
			const closures = LocationStore.getState().locationClosures;
			if (
				loc &&
				isLocationOrderingBlockedAt(at, loc, closures, { kind: "catering" })
			) {
				return;
			}
		}
		addItem(pending);
		if ("vibrate" in navigator) {
			navigator.vibrate(100);
		}
		if (typeof window !== "undefined" && window.history.length > 1) {
			router.back();
		} else {
			router.push("/catering");
		}
	}, [addItem, franchiseLocationIds, locations, router, cateringCfg?.minimum_notice_hours]);

	if (items.length === 0) {
		return <main className="min-h-screen bg-stone-50" />;
	}

	if (!item) notFound();

	const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

	return (
		<>
			<ItemCustomizationView
				item={item}
				beforeAddToCart={beforeAddToCart}
			/>
			<CateringPreflightModal
				open={preflightOpen}
				onClose={handlePreflightClose}
				onSaved={handlePreflightSaved}
				locations={locations}
				googleMapsApiKey={googleMapsApiKey}
				minimumNoticeHours={cateringCfg?.minimum_notice_hours}
				allowsDelivery={allowsDelivery}
			/>
		</>
	);
}
