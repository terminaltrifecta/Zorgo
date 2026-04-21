"use client";

import React, { useEffect, useLayoutEffect, useRef } from "react";
import { loadGoogleMapsScript } from "./loadGoogleMapsScript";

const PAC_ZINDEX_STYLE_ID = "zorgo-google-pac-container-zindex";

/** One global rule: Google's `.pac-container` is `body`-mounted with a low default z-index. */
function ensurePacContainerAboveModals() {
	if (typeof document === "undefined") return;
	if (document.getElementById(PAC_ZINDEX_STYLE_ID)) return;
	const style = document.createElement("style");
	style.id = PAC_ZINDEX_STYLE_ID;
	style.textContent = `.pac-container { z-index: 200000 !important; }`;
	document.head.appendChild(style);
}

export interface DeliveryAddressFieldProps {
	value: string;
	onChange: (value: string) => void;
	/** Called when the user selects a Places suggestion and coordinates are available. */
	onCoordinatesChange?: (coords: { lat: number; lng: number } | null) => void;
	googleMapsApiKey?: string;
	id?: string;
	/** Remount autocomplete when the dialog opens (incrementing counter). */
	resetKey?: number;
}

const inputClass =
	"mt-1 w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none focus:border-zinc-500";

/**
 * Plain text input, or Google Places Autocomplete when `googleMapsApiKey` is set.
 */
export function DeliveryAddressField({
	value,
	onChange,
	onCoordinatesChange,
	googleMapsApiKey,
	id = "catering-delivery-address",
	resetKey = 0,
}: DeliveryAddressFieldProps) {
	const inputRef = useRef<HTMLInputElement>(null);
	const autocompleteRef = useRef<unknown>(null);
	const onChangeRef = useRef(onChange);
	onChangeRef.current = onChange;
	const onCoordinatesChangeRef = useRef(onCoordinatesChange);
	onCoordinatesChangeRef.current = onCoordinatesChange;

	useLayoutEffect(() => {
		if (!googleMapsApiKey) return;
		ensurePacContainerAboveModals();
	}, [googleMapsApiKey]);

	useEffect(() => {
		if (!googleMapsApiKey || !inputRef.current) return;

		let cancelled = false;
		const inputEl = inputRef.current;

		void loadGoogleMapsScript(googleMapsApiKey)
			.then(() => {
				if (cancelled || !inputEl) return;
				const maps = (
					window as unknown as {
						google?: {
							maps?: {
								places?: {
									Autocomplete: new (
										el: HTMLInputElement,
										opts?: object,
									) => {
										addListener: (ev: string, fn: () => void) => void;
										getPlace: () => {
											formatted_address?: string;
											name?: string;
											geometry?: {
												location?: { lat: () => number; lng: () => number };
											};
										};
									};
								};
								event?: { clearInstanceListeners: (obj: unknown) => void };
							};
						};
					}
				).google?.maps;
				const Autocomplete = maps?.places?.Autocomplete;
				if (!Autocomplete) return;

				const ac = new Autocomplete(inputEl, {
					componentRestrictions: { country: "us" },
					fields: ["formatted_address", "name", "geometry"],
				});
				autocompleteRef.current = ac;
				ac.addListener("place_changed", () => {
					const place = ac.getPlace();
					const line =
						place.formatted_address?.trim() || place.name?.trim();
					if (line) onChangeRef.current(line);
					const loc = place.geometry?.location;
					if (loc && onCoordinatesChangeRef.current) {
						onCoordinatesChangeRef.current({ lat: loc.lat(), lng: loc.lng() });
					} else if (onCoordinatesChangeRef.current) {
						onCoordinatesChangeRef.current(null);
					}
				});
			})
			.catch(() => {
				/* user can still type; no autocomplete */
			});

		return () => {
			cancelled = true;
			const ac = autocompleteRef.current;
			autocompleteRef.current = null;
			const clear = (
				window as unknown as {
					google?: { maps?: { event?: { clearInstanceListeners: (o: unknown) => void } } };
				}
			).google?.maps?.event?.clearInstanceListeners;
			if (ac && clear) clear(ac);
		};
	}, [googleMapsApiKey, resetKey]);

	useEffect(() => {
		if (inputRef.current && googleMapsApiKey) {
			inputRef.current.value = value;
		}
	}, [value, googleMapsApiKey, resetKey]);

	// When the field remounts, clear any stale coordinates.
	useEffect(() => {
		onCoordinatesChangeRef.current?.(null);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [resetKey]);

	if (!googleMapsApiKey) {
		return (
			<div>
				<label htmlFor={id} className="text-sm font-medium text-zinc-800">
					Delivery address
				</label>
				<input
					id={id}
					type="text"
					autoComplete="street-address"
					className={inputClass}
					placeholder="Street, city, state ZIP"
					value={value}
					onChange={(e) => onChange(e.target.value)}
				/>
			</div>
		);
	}

	return (
		<div>
			<label htmlFor={id} className="text-sm font-medium text-zinc-800">
				Delivery address
			</label>
			<input
				ref={inputRef}
				id={id}
				type="text"
				autoComplete="off"
				className={inputClass}
				placeholder="Start typing your address"
				defaultValue={value}
			/>
			<p className="mt-1 text-xs text-zinc-500">
				Choose a suggestion so the full formatted address is saved.
			</p>
		</div>
	);
}
