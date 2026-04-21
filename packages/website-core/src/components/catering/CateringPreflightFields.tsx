"use client";

import React from "react";
import type { Location } from "@zorgo/universal/interfaces";
import type { CateringPreflightMode } from "@zorgo/universal/utils/cateringCartUtils";
import { CateringDatetimeField } from "./CateringDatetimeField";
import { DeliveryAddressField } from "./DeliveryAddressField";

const LABEL_CLASS = "text-sm font-medium text-zinc-800";
const SELECT_CLASS =
	"mt-1 w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none focus:border-zinc-500";

export interface CateringPreflightFieldsProps {
	mode: CateringPreflightMode;
	onModeChange: (mode: CateringPreflightMode) => void;
	locations: Location[];
	pickupLocationId: number;
	onPickupLocationIdChange: (locationId: number) => void;
	deliveryAddress: string;
	onDeliveryAddressChange: (value: string) => void;
	/** Called when the user selects a Places suggestion and coordinates become available. */
	onDeliveryCoordinatesChange?: (coords: { lat: number; lng: number } | null) => void;
	datetimeLocal: string;
	onDatetimeLocalChange: (value: string) => void;
	minDatetimeLocal: string;
	googleMapsApiKey?: string;
	/** Bump to remount Places autocomplete (e.g. dialog open). */
	deliveryAddressResetKey?: number;
	fulfillmentRadioName?: string;
	storeSelectId?: string;
	datetimeInputId?: string;
	error: string | null;
	labelClassName?: string;
	selectClassName?: string;
	/**
	 * When false, delivery is not available for this franchise.
	 * The delivery radio is hidden and the section heading becomes "Pickup Details".
	 */
	allowsDelivery?: boolean;
}

export function CateringPreflightFields({
	mode,
	onModeChange,
	locations,
	pickupLocationId,
	onPickupLocationIdChange,
	deliveryAddress,
	onDeliveryAddressChange,
	onDeliveryCoordinatesChange,
	datetimeLocal,
	onDatetimeLocalChange,
	minDatetimeLocal,
	googleMapsApiKey,
	deliveryAddressResetKey = 0,
	fulfillmentRadioName = "catering-fulfillment",
	storeSelectId = "catering-store",
	datetimeInputId = "catering-when",
	error,
	labelClassName = LABEL_CLASS,
	selectClassName = SELECT_CLASS,
	allowsDelivery = true,
}: CateringPreflightFieldsProps) {
	return (
		<div className="space-y-4">
			{allowsDelivery ? (
				<fieldset>
					<legend className={labelClassName}>Fulfillment</legend>
					<div className="mt-2 flex gap-4">
						<label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-800">
							<input
								type="radio"
								name={fulfillmentRadioName}
								checked={mode === "pickup"}
								onChange={() => onModeChange("pickup")}
								className="border-zinc-400 text-zinc-700"
							/>
							Pickup
						</label>
						<label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-800">
							<input
								type="radio"
								name={fulfillmentRadioName}
								checked={mode === "delivery"}
								onChange={() => onModeChange("delivery")}
								className="border-zinc-400 text-zinc-700"
							/>
							Delivery
						</label>
					</div>
				</fieldset>
			) : (
				<div className={labelClassName}>Pickup Details</div>
			)}

			{mode === "pickup" || !allowsDelivery ? (
				<div>
					<label htmlFor={storeSelectId} className={labelClassName}>
						Store
					</label>
					<select
						id={storeSelectId}
						className={selectClassName}
						value={pickupLocationId || ""}
						onChange={(e) => onPickupLocationIdChange(Number(e.target.value))}>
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
				<div key={deliveryAddressResetKey}>
					<DeliveryAddressField
						value={deliveryAddress}
						onChange={onDeliveryAddressChange}
						onCoordinatesChange={onDeliveryCoordinatesChange}
						googleMapsApiKey={googleMapsApiKey}
						resetKey={deliveryAddressResetKey}
					/>
				</div>
			)}

			<CateringDatetimeField
				id={datetimeInputId}
				min={minDatetimeLocal}
				value={datetimeLocal}
				onChange={onDatetimeLocalChange}
				labelClassName={labelClassName}
				inputClassName={selectClassName}
			/>

			{error ? (
				<p className="text-sm text-red-600" role="alert">
					{error}
				</p>
			) : null}
		</div>
	);
}
