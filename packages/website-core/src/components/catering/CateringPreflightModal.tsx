"use client";

import React, { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Dialog, Transition } from "@headlessui/react";
import type { Location, Order } from "@zorgo/universal/interfaces";
import { CartStore, LocationStore } from "@zorgo/universal/store";
import {
	ORDER_TYPE_DELIVERY,
	ORDER_TYPE_TAKEOUT,
	SCHEDULED_TIME_REQUESTED_MIN_UNIX_SECONDS,
} from "@zorgo/universal/utils/cateringCartUtils";
import { isLocationOrderingBlockedAt } from "@zorgo/universal";
import { DeliveryAddressField } from "./DeliveryAddressField";

function pad2(n: number) {
	return String(n).padStart(2, "0");
}

export function formatDatetimeLocalValue(d: Date): string {
	return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function defaultScheduledDatetimeLocal(): string {
	const d = new Date();
	d.setMinutes(d.getMinutes() + 90, 0, 0);
	return formatDatetimeLocalValue(d);
}

function scheduledInputToUnixSeconds(value: string): number {
	return Math.floor(new Date(value).getTime() / 1000);
}

export interface CateringPreflightModalProps {
	open: boolean;
	onClose: () => void;
	/** Called after cart `workingOrder` is patched successfully. */
	onSaved: () => void;
	locations: Location[];
	googleMapsApiKey?: string;
}

function prefillFromOrder(order: Order, locations: Location[]) {
	const hubId = locations[0]?.location_id ?? 0;
	const isDelivery = order.type_id === ORDER_TYPE_DELIVERY;
	const mode: "pickup" | "delivery" = isDelivery ? "delivery" : "pickup";

	let pickupLocationId = hubId;
	if (
		order.location_id > 0 &&
		locations.some((l) => l.location_id === order.location_id)
	) {
		pickupLocationId = order.location_id;
	}

	let datetimeLocal = defaultScheduledDatetimeLocal();
	if (
		order.time_requested != null &&
		order.time_requested >= SCHEDULED_TIME_REQUESTED_MIN_UNIX_SECONDS
	) {
		datetimeLocal = formatDatetimeLocalValue(new Date(order.time_requested * 1000));
	}

	return {
		mode,
		pickupLocationId,
		datetimeLocal,
		deliveryAddress: order.delivery_address ?? "",
	};
}

export function CateringPreflightModal({
	open,
	onClose,
	onSaved,
	locations,
	googleMapsApiKey,
}: CateringPreflightModalProps) {
	const [mode, setMode] = useState<"pickup" | "delivery">("pickup");
	const [pickupLocationId, setPickupLocationId] = useState(0);
	const [datetimeLocal, setDatetimeLocal] = useState(defaultScheduledDatetimeLocal);
	const [deliveryAddress, setDeliveryAddress] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [resetKey, setResetKey] = useState(0);

	const hubLocationId = locations[0]?.location_id ?? 0;

	const syncFromCart = useCallback(() => {
		const order = CartStore.getState().workingOrder;
		const next = prefillFromOrder(order, locations);
		setMode(next.mode);
		setPickupLocationId(
			next.pickupLocationId > 0 ? next.pickupLocationId : hubLocationId,
		);
		setDatetimeLocal(next.datetimeLocal);
		setDeliveryAddress(next.deliveryAddress);
		setError(null);
		setResetKey((k) => k + 1);
	}, [locations, hubLocationId]);

	useEffect(() => {
		if (open) {
			syncFromCart();
		}
	}, [open, syncFromCart]);

	const minDatetimeLocal = useMemo(() => formatDatetimeLocalValue(new Date()), []);

	const handleSave = () => {
		setError(null);
		const at = new Date(datetimeLocal);
		if (at.getTime() < Date.now()) {
			setError("Please choose a future date and time.");
			return;
		}

		const unix = scheduledInputToUnixSeconds(datetimeLocal);
		if (!Number.isFinite(unix) || unix < SCHEDULED_TIME_REQUESTED_MIN_UNIX_SECONDS) {
			setError("Please choose a date and time for your order.");
			return;
		}

		const closures = LocationStore.getState().locationClosures;

		if (mode === "pickup") {
			if (!pickupLocationId || !locations.some((l) => l.location_id === pickupLocationId)) {
				setError("Please select a pickup location.");
				return;
			}
			const pickupLoc = locations.find((l) => l.location_id === pickupLocationId)!;
			if (isLocationOrderingBlockedAt(at, pickupLoc, closures, { kind: "catering" })) {
				setError(
					"That pickup time is not available (outside hours, closure day, or restaurant temporarily closed).",
				);
				return;
			}
			CartStore.getState().applyCateringPreflight({
				type_id: ORDER_TYPE_TAKEOUT,
				location_id: pickupLocationId,
				time_requested: unix,
			});
		} else {
			const line = deliveryAddress.trim();
			if (!line) {
				setError("Please enter a delivery address.");
				return;
			}
			if (!hubLocationId) {
				setError("No restaurant locations are available for delivery.");
				return;
			}
			const hubLoc = locations.find((l) => l.location_id === hubLocationId)!;
			if (isLocationOrderingBlockedAt(at, hubLoc, closures, { kind: "catering" })) {
				setError(
					"That delivery time is not available (outside hours, closure day, or restaurant temporarily closed).",
				);
				return;
			}
			CartStore.getState().applyCateringPreflight({
				type_id: ORDER_TYPE_DELIVERY,
				location_id: hubLocationId,
				time_requested: unix,
				delivery_address: line,
			});
		}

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

							<div className="mt-5 space-y-4">
								<fieldset>
									<legend className="text-sm font-medium text-zinc-800">Fulfillment</legend>
									<div className="mt-2 flex gap-4">
										<label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-800">
											<input
												type="radio"
												name="catering-fulfillment"
												checked={mode === "pickup"}
												onChange={() => setMode("pickup")}
												className="border-zinc-400 text-zinc-700"
											/>
											Pickup
										</label>
										<label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-800">
											<input
												type="radio"
												name="catering-fulfillment"
												checked={mode === "delivery"}
												onChange={() => setMode("delivery")}
												className="border-zinc-400 text-zinc-700"
											/>
											Delivery
										</label>
									</div>
								</fieldset>

								{mode === "pickup" ? (
									<div>
										<label
											htmlFor="catering-store"
											className="text-sm font-medium text-zinc-800">
											Store
										</label>
										<select
											id="catering-store"
											className="mt-1 w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none focus:border-zinc-500"
											value={pickupLocationId || ""}
											onChange={(e) => setPickupLocationId(Number(e.target.value))}>
											<option value="" disabled>
												Select a store
											</option>
											{locations.map((loc) => (
												<option key={loc.location_id} value={loc.location_id}>
													{loc.name}
													{loc.address ? ` — ${loc.address}` : ""}
												</option>
											))}
										</select>
									</div>
								) : (
									<div key={resetKey}>
										<DeliveryAddressField
											value={deliveryAddress}
											onChange={setDeliveryAddress}
											googleMapsApiKey={googleMapsApiKey}
											resetKey={resetKey}
										/>
									</div>
								)}

								<div>
									<label
										htmlFor="catering-when"
										className="text-sm font-medium text-zinc-800">
										Date and time
									</label>
									<input
										id="catering-when"
										type="datetime-local"
										min={minDatetimeLocal}
										className="mt-1 w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none focus:border-zinc-500"
										value={datetimeLocal}
										onChange={(e) => setDatetimeLocal(e.target.value)}
									/>
								</div>

								{error ? (
									<p className="text-sm text-red-600" role="alert">
										{error}
									</p>
								) : null}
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
