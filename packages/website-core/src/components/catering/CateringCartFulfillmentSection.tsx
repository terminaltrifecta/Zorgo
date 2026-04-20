"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Location } from "@zorgo/universal/interfaces";
import { CartStore, LocationStore } from "@zorgo/universal/store";
import {
	defaultScheduledDatetimeLocal,
	formatDatetimeLocalValue,
	minScheduledDatetimeLocalForNotice,
	prefillCateringFieldsFromOrder,
	validateCateringPreflight,
	type CateringPreflightMode,
} from "@zorgo/universal/utils/cateringCartUtils";
import { CateringPreflightFields } from "./CateringPreflightFields";

export interface CateringCartFulfillmentSectionProps {
	locations: Location[];
	googleMapsApiKey?: string;
	/** When catering line items change, re-prefill from the working order. */
	resetSignature: string;
	/** Franchise minimum advance booking (`franchise_catering_config.minimum_notice_hours`). */
	minimumNoticeHours?: number | null;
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

	return (
		<div className="space-y-2">
			<div className="text-sm font-medium text-zinc-800">Catering pickup or delivery</div>
			<CateringPreflightFields
				mode={mode}
				onModeChange={onModeChange}
				locations={locations}
				pickupLocationId={pickupLocationId}
				onPickupLocationIdChange={onPickupLocationIdChange}
				deliveryAddress={deliveryAddress}
				onDeliveryAddressChange={onDeliveryAddressChange}
				datetimeLocal={datetimeLocal}
				onDatetimeLocalChange={onDatetimeLocalChange}
				minDatetimeLocal={minDatetimeLocal}
				googleMapsApiKey={googleMapsApiKey}
				deliveryAddressResetKey={deliveryResetKey}
				fulfillmentRadioName="cart-catering-fulfillment"
				storeSelectId="cart-catering-store"
				datetimeInputId="cart-catering-when"
				error={commitError}
			/>
		</div>
	);
}
