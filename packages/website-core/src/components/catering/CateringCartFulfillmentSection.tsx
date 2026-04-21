"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FranchiseDeliveryConfig, Location } from "@zorgo/universal/interfaces";
import { CartStore, LocationStore } from "@zorgo/universal/store";
import {
	defaultScheduledDatetimeLocal,
	minScheduledDatetimeLocalForNotice,
	prefillCateringFieldsFromOrder,
	validateCateringPreflight,
	type CateringPreflightMode,
} from "@zorgo/universal/utils/cateringCartUtils";
import { calcDeliveryFeeCents, haversineDistanceMiles, type DeliveryFeeBreakdown } from "@zorgo/universal/utils/deliveryUtils";
import { geocodeAddressWithMapsApi } from "../../utils/geocodingUtils";
import { loadGoogleMapsScript } from "./loadGoogleMapsScript";
import { CateringPreflightFields } from "./CateringPreflightFields";

export interface CateringCartFulfillmentSectionProps {
	locations: Location[];
	googleMapsApiKey?: string;
	/** When catering line items change, re-prefill from the working order. */
	resetSignature: string;
	/** Franchise minimum advance booking (`franchise_catering_config.minimum_notice_hours`). */
	minimumNoticeHours?: number | null;
	/** When false, delivery is not available — only pickup is offered. */
	allowsDelivery?: boolean;
	/** Delivery pricing config from `franchise_delivery_config`. */
	deliveryConfig?: FranchiseDeliveryConfig | null;
	/** Address of the pickup/hub store used to calculate delivery distance. */
	storeAddress?: string;
	/** Called whenever the computed delivery fee changes with a full breakdown. */
	onDeliveryFeeChange?: (breakdown: DeliveryFeeBreakdown) => void;
}

type CateringDraft = {
	mode: CateringPreflightMode;
	pickupLocationId: number;
	datetimeLocal: string;
	deliveryAddress: string;
};

export function CateringCartFulfillmentSection({
	locations,
	googleMapsApiKey,
	resetSignature,
	minimumNoticeHours,
	allowsDelivery = true,
	deliveryConfig,
	storeAddress,
	onDeliveryFeeChange,
}: CateringCartFulfillmentSectionProps) {
	const hubLocationId = locations[0]?.location_id ?? 0;
	const [mode, setMode] = useState<CateringPreflightMode>("pickup");
	const [pickupLocationId, setPickupLocationId] = useState(0);
	const [datetimeLocal, setDatetimeLocal] = useState(() =>
		defaultScheduledDatetimeLocal(minimumNoticeHours),
	);
	const [deliveryAddress, setDeliveryAddress] = useState("");
	const [commitError, setCommitError] = useState<string | null>(null);
	const [deliveryResetKey, setDeliveryResetKey] = useState(0);
	const [deliveryCoords, setDeliveryCoords] = useState<{ lat: number; lng: number } | null>(null);

	const minDatetimeLocal = useMemo(
		() => minScheduledDatetimeLocalForNotice(minimumNoticeHours),
		[minimumNoticeHours],
	);

	const commitDraft = useCallback(
		(draft: CateringDraft) => {
			if (locations.length === 0) return;
			const closures = LocationStore.getState().locationClosures;
			const result = validateCateringPreflight({
				mode: draft.mode,
				datetimeLocal: draft.datetimeLocal,
				deliveryAddress: draft.deliveryAddress,
				pickupLocationId: draft.pickupLocationId,
				hubLocationId,
				locations,
				closures,
				minimumNoticeHours,
			});
			if (result.ok) {
				CartStore.getState().applyCateringPreflight(result.applyInput);
				setCommitError(null);
			} else {
				if (result.invalidateStoredSchedule) {
					CartStore.getState().clearCateringSchedule();
					setDatetimeLocal(minScheduledDatetimeLocalForNotice(minimumNoticeHours));
				}
				setCommitError(result.error);
			}
		},
		[locations, hubLocationId, minimumNoticeHours],
	);

	const commitDraftRef = useRef(commitDraft);
	commitDraftRef.current = commitDraft;

	// Compute delivery fee whenever delivery mode + coordinates are available
	const onDeliveryFeeChangeRef = useRef(onDeliveryFeeChange);
	onDeliveryFeeChangeRef.current = onDeliveryFeeChange;

	const zeroBreakdown: DeliveryFeeBreakdown = {
		baseFeeCents: 0,
		surchargeFeeCents: 0,
		totalFeeCents: 0,
		distanceMiles: 0,
		excessMiles: 0,
	};

	useEffect(() => {
		if (mode !== "delivery" || !deliveryConfig) {
			onDeliveryFeeChangeRef.current?.(zeroBreakdown);
			return;
		}

		let cancelled = false;

		const computeFee = async () => {
			// If we have user coordinates from Places API, use them directly.
			// Otherwise try to geocode the typed address.
			let userCoords = deliveryCoords;
			if (!userCoords && deliveryAddress.trim()) {
				if (googleMapsApiKey) {
					await loadGoogleMapsScript(googleMapsApiKey).catch(() => null);
				}
				userCoords = await geocodeAddressWithMapsApi(deliveryAddress.trim());
			}

			if (cancelled || !userCoords) {
				onDeliveryFeeChangeRef.current?.(zeroBreakdown);
				return;
			}

			// Geocode the store address if we have it.
			let storeCoords: { lat: number; lng: number } | null = null;
			if (storeAddress) {
				if (googleMapsApiKey) {
					await loadGoogleMapsScript(googleMapsApiKey).catch(() => null);
				}
				storeCoords = await geocodeAddressWithMapsApi(storeAddress);
			}

			if (cancelled) return;

			if (!storeCoords) {
				// Can't calculate distance without store coords; show base fee only.
				const baseFeeOnly: DeliveryFeeBreakdown = {
					baseFeeCents: deliveryConfig.delivery_fee ?? 0,
					surchargeFeeCents: 0,
					totalFeeCents: deliveryConfig.delivery_fee ?? 0,
					distanceMiles: 0,
					excessMiles: 0,
				};
				onDeliveryFeeChangeRef.current?.(baseFeeOnly);
				return;
			}

			const distanceMiles = haversineDistanceMiles(
				storeCoords.lat,
				storeCoords.lng,
				userCoords.lat,
				userCoords.lng,
			);
			const breakdown = calcDeliveryFeeCents(distanceMiles, deliveryConfig);
			onDeliveryFeeChangeRef.current?.(breakdown);
		};

		void computeFee();

		return () => {
			cancelled = true;
		};
		// zeroBreakdown is a stable object literal defined outside the effect — safe to omit
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [mode, deliveryCoords, deliveryAddress, deliveryConfig, storeAddress, googleMapsApiKey]);

	useEffect(() => {
		if (locations.length === 0) return;
		const next = prefillCateringFieldsFromOrder(
			CartStore.getState().workingOrder,
			locations,
			{ minimumNoticeHours },
		);
		const pickup =
			next.pickupLocationId > 0 ? next.pickupLocationId : hubLocationId;
		setMode(next.mode);
		setPickupLocationId(pickup);
		setDatetimeLocal(next.datetimeLocal);
		setDeliveryAddress(next.deliveryAddress);
		setDeliveryResetKey((k) => k + 1);
		commitDraftRef.current({
			mode: next.mode,
			pickupLocationId: pickup,
			datetimeLocal: next.datetimeLocal,
			deliveryAddress: next.deliveryAddress,
		});
	}, [resetSignature, locations, hubLocationId, minimumNoticeHours]);

	const onModeChange = useCallback(
		(m: CateringPreflightMode) => {
			setMode(m);
			commitDraft({
				mode: m,
				pickupLocationId,
				datetimeLocal,
				deliveryAddress,
			});
		},
		[pickupLocationId, datetimeLocal, deliveryAddress, commitDraft],
	);

	const onPickupLocationIdChange = useCallback(
		(id: number) => {
			setPickupLocationId(id);
			commitDraft({
				mode,
				pickupLocationId: id,
				datetimeLocal,
				deliveryAddress,
			});
		},
		[mode, datetimeLocal, deliveryAddress, commitDraft],
	);

	const onDatetimeLocalChange = useCallback(
		(v: string) => {
			setDatetimeLocal(v);
			commitDraft({
				mode,
				pickupLocationId,
				datetimeLocal: v,
				deliveryAddress,
			});
		},
		[mode, pickupLocationId, deliveryAddress, commitDraft],
	);

	const onDeliveryAddressChange = useCallback(
		(v: string) => {
			setDeliveryAddress(v);
			commitDraft({
				mode,
				pickupLocationId,
				datetimeLocal,
				deliveryAddress: v,
			});
		},
		[mode, pickupLocationId, datetimeLocal, commitDraft],
	);

	const onDeliveryCoordinatesChange = useCallback(
		(coords: { lat: number; lng: number } | null) => {
			setDeliveryCoords(coords);
		},
		[],
	);

	return (
		<div className="space-y-2">
			<div className="text-sm font-medium text-zinc-800">
				{allowsDelivery ? "Catering pickup or delivery" : "Catering pickup"}
			</div>
			<CateringPreflightFields
				mode={mode}
				onModeChange={onModeChange}
				locations={locations}
				pickupLocationId={pickupLocationId}
				onPickupLocationIdChange={onPickupLocationIdChange}
				deliveryAddress={deliveryAddress}
				onDeliveryAddressChange={onDeliveryAddressChange}
				onDeliveryCoordinatesChange={onDeliveryCoordinatesChange}
				datetimeLocal={datetimeLocal}
				onDatetimeLocalChange={onDatetimeLocalChange}
				minDatetimeLocal={minDatetimeLocal}
				googleMapsApiKey={googleMapsApiKey}
				deliveryAddressResetKey={deliveryResetKey}
				fulfillmentRadioName="cart-catering-fulfillment"
				storeSelectId="cart-catering-store"
				datetimeInputId="cart-catering-when"
				error={commitError}
				allowsDelivery={allowsDelivery}
			/>
		</div>
	);
}
