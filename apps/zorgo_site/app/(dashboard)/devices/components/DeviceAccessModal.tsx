"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@headlessui/react";
import { MapPin, Plus, X } from "lucide-react";
import { getLocationDisplayName, useModalStore } from "@zorgo";
import ModalBase from "@/components/ModalBase";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { deviceTypeLabel, type ManagedDevice } from "../types";
import type { Location } from "@zorgo/universal/interfaces";

export interface DeviceAccessModalProps {
	device: ManagedDevice;
	locations: Location[];
	onGrant: (deviceId: number, locationId: number) => Promise<ManagedDevice | void>;
	onRevoke: (deviceId: number, locationId: number) => Promise<ManagedDevice | void>;
}

export default function DeviceAccessModal({
	device: initialDevice,
	locations,
	onGrant,
	onRevoke,
}: DeviceAccessModalProps) {
	const close = useModalStore((state) => state.close);
	const [device, setDevice] = useState(initialDevice);
	const [grantLocationId, setGrantLocationId] = useState("");
	const [pending, setPending] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		setDevice(initialDevice);
	}, [initialDevice]);

	const availableGrantLocations = useMemo(
		() =>
			locations.filter(
				(location) =>
					location.location_id > 0 &&
					!device.accessLocations.some(
						(access) => access.location_id === location.location_id,
					),
			),
		[device.accessLocations, locations],
	);

	const handleGrant = async () => {
		const locationId = Number(grantLocationId);
		if (!locationId) {
			setError("Choose a location to grant.");
			return;
		}
		setPending(`grant-${locationId}`);
		setError(null);
		try {
			const updated = await onGrant(device.deviceId, locationId);
			if (updated) setDevice(updated);
			setGrantLocationId("");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Grant failed");
		} finally {
			setPending(null);
		}
	};

	const handleRevoke = async (locationId: number) => {
		setPending(`revoke-${locationId}`);
		setError(null);
		try {
			const updated = await onRevoke(device.deviceId, locationId);
			if (updated) setDevice(updated);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Revoke failed");
		} finally {
			setPending(null);
		}
	};

	return (
		<ModalBase
			title={device.deviceName || `Device ${device.deviceId}`}
			description={`${deviceTypeLabel(device.appSource)} · manage which locations this device can access.`}
			saveLabel="Done"
			onSave={close}
		>
			<div className="flex flex-col gap-6 overflow-y-auto max-h-[50vh] pr-1">
				<div className="rounded-xl border border-white/10 bg-darkerBg/60 p-4">
					<div className="text-xs font-medium uppercase tracking-wider text-white/45">
						Home location
					</div>
					<div className="mt-2 flex items-center gap-2 text-white/85">
						<MapPin className="h-4 w-4 text-white/45" />
						<span className="font-medium">
							{device.homeLocation?.name ?? "Unresolved"}
						</span>
					</div>
					<p className="mt-1 text-sm text-white/45">Set at first approval and cannot be removed here.</p>
				</div>

				<div>
					<div className="text-sm font-medium text-white/60 mb-3">Accessible locations</div>
					<div className="flex flex-wrap gap-2">
						{device.accessLocations.map((location) => {
							const isHome =
								location.location_id === device.homeLocation?.location_id;
							return (
								<div
									key={location.location_id}
									className="flex items-center gap-2 rounded-full border border-faintWhite bg-lighterBg/80 px-3 py-1.5 text-sm text-white/85"
								>
									<span>{location.name}</span>
									{isHome ? (
										<span className="text-[10px] uppercase tracking-wider text-white/40">
											Home
										</span>
									) : (
										<button
											type="button"
											disabled={pending === `revoke-${location.location_id}`}
											onClick={() => void handleRevoke(location.location_id)}
											className="rounded-full p-0.5 text-white/40 hover:bg-white/10 hover:text-white disabled:opacity-30"
											aria-label={`Remove ${location.name}`}
										>
											<X className="h-3.5 w-3.5" />
										</button>
									)}
								</div>
							);
						})}
					</div>
				</div>

				<div className="rounded-xl border border-white/10 bg-darkerBg/40 p-4 space-y-3">
					<div className="text-sm font-medium text-white/60">Grant another location</div>
					<Select
						value={grantLocationId || undefined}
						onValueChange={setGrantLocationId}
					>
						<SelectTrigger className="h-11 rounded-xl border-faintWhite bg-lighterBg text-white">
							<SelectValue placeholder="Select a location" />
						</SelectTrigger>
						<SelectContent className="border-faintWhite bg-darkerBg text-white">
							{availableGrantLocations.map((location) => (
								<SelectItem
									key={location.location_id}
									value={String(location.location_id)}
								>
									{getLocationDisplayName(location)}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<Button
						onClick={() => void handleGrant()}
						disabled={availableGrantLocations.length === 0 || pending?.startsWith("grant")}
						className="flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 font-semibold text-primaryBg transition hover:opacity-90 disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-white/45"
					>
						<Plus className="h-4 w-4" />
						Grant access
					</Button>
					{availableGrantLocations.length === 0 ? (
						<p className="text-sm text-white/40">No additional locations available.</p>
					) : null}
				</div>

				{error ? (
					<div className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
						{error}
					</div>
				) : null}
			</div>
		</ModalBase>
	);
}
