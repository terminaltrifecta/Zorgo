"use client";

import React, { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Dialog, Transition } from "@headlessui/react";
import type { Location } from "@zorgo/universal/interfaces";
import { CartStore, LocationStore } from "@zorgo/universal/store";
import {
	defaultScheduledDatetimeLocal,
	minScheduledDatetimeLocalForNotice,
	prefillCateringFieldsFromOrder,
	validateCateringPreflight,
} from "@zorgo/universal/utils/cateringCartUtils";
import { CateringPreflightFields } from "./CateringPreflightFields";

export type { CateringPreflightMode } from "@zorgo/universal/utils/cateringCartUtils";

export { formatDatetimeLocalValue } from "@zorgo/universal/utils/cateringCartUtils";

export interface CateringPreflightModalProps {
	open: boolean;
	onClose: () => void;
	/** Called after cart `workingOrder` is patched successfully. */
	onSaved: () => void;
	locations: Location[];
	googleMapsApiKey?: string;
	/** Franchise minimum advance booking (`franchise_catering_config.minimum_notice_hours`). */
	minimumNoticeHours?: number | null;
	/** When false, delivery option is hidden and only pickup is offered. */
	allowsDelivery?: boolean;
}

export function CateringPreflightModal({
	open,
	onClose,
	onSaved,
	locations,
	googleMapsApiKey,
	minimumNoticeHours,
	allowsDelivery = true,
}: CateringPreflightModalProps) {
	const [mode, setMode] = useState<"pickup" | "delivery">("pickup");
	const [pickupLocationId, setPickupLocationId] = useState(0);
	const [datetimeLocal, setDatetimeLocal] = useState(() =>
		defaultScheduledDatetimeLocal(minimumNoticeHours),
	);
	const [deliveryAddress, setDeliveryAddress] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [resetKey, setResetKey] = useState(0);

	const hubLocationId = locations[0]?.location_id ?? 0;

	const syncFromCart = useCallback(() => {
		const order = CartStore.getState().workingOrder;
		const next = prefillCateringFieldsFromOrder(order, locations, {
			minimumNoticeHours,
		});
		setMode(next.mode);
		setPickupLocationId(
			next.pickupLocationId > 0 ? next.pickupLocationId : hubLocationId,
		);
		setDatetimeLocal(next.datetimeLocal);
		setDeliveryAddress(next.deliveryAddress);
		setError(null);
		setResetKey((k) => k + 1);
	}, [locations, hubLocationId, minimumNoticeHours]);

	useEffect(() => {
		if (open) {
			syncFromCart();
		}
	}, [open, syncFromCart]);

	const minDatetimeLocal = useMemo(
		() => minScheduledDatetimeLocalForNotice(minimumNoticeHours),
		[minimumNoticeHours],
	);

	const handleSave = () => {
		setError(null);
		const closures = LocationStore.getState().locationClosures;
		const result = validateCateringPreflight({
			mode,
			datetimeLocal,
			deliveryAddress,
			pickupLocationId,
			hubLocationId,
			locations,
			closures,
			minimumNoticeHours,
		});
		if (!result.ok) {
			setError(result.error);
			return;
		}
		CartStore.getState().applyCateringPreflight(result.applyInput);
		onSaved();
	};

	return (
		<Transition show={open} as={Fragment}>
			<Dialog onClose={onClose} className="relative z-[10000]">
				<Transition.Child
					as={Fragment}
					enter="ease-out duration-200"
					enterFrom="opacity-0"
					enterTo="opacity-100"
					leave="ease-in duration-150"
					leaveFrom="opacity-100"
					leaveTo="opacity-0">
					<div className="fixed inset-0 bg-black/40" aria-hidden="true" />
				</Transition.Child>
				<div className="fixed inset-0 flex items-center justify-center p-4">
					<Transition.Child
						as={Fragment}
						enter="ease-out duration-200"
						enterFrom="opacity-0 scale-95"
						enterTo="opacity-100 scale-100"
						leave="ease-in duration-150"
						leaveFrom="opacity-100 scale-100"
						leaveTo="opacity-0 scale-95">
						<Dialog.Panel className="mx-auto w-full max-w-md rounded-lg border border-zinc-200 bg-white p-6 shadow-lg">
							<Dialog.Title className="text-lg font-semibold text-zinc-900">
								Order details
							</Dialog.Title>
							<p className="mt-1 text-sm text-zinc-600">
								Set pickup or delivery and when you need the order before adding items.
							</p>

							<div className="mt-5">
								<CateringPreflightFields
									mode={mode}
									onModeChange={setMode}
									locations={locations}
									pickupLocationId={pickupLocationId}
									onPickupLocationIdChange={setPickupLocationId}
									deliveryAddress={deliveryAddress}
									onDeliveryAddressChange={setDeliveryAddress}
									datetimeLocal={datetimeLocal}
									onDatetimeLocalChange={setDatetimeLocal}
									minDatetimeLocal={minDatetimeLocal}
									googleMapsApiKey={googleMapsApiKey}
									deliveryAddressResetKey={resetKey}
									error={error}
									allowsDelivery={allowsDelivery}
								/>
							</div>

							<div className="mt-6 flex justify-end gap-2">
								<button
									type="button"
									onClick={onClose}
									className="rounded border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50">
									Cancel
								</button>
								<button
									type="button"
									onClick={handleSave}
									className="rounded bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800">
									Save and continue
								</button>
							</div>
						</Dialog.Panel>
					</Transition.Child>
				</div>
			</Dialog>
		</Transition>
	);
}
