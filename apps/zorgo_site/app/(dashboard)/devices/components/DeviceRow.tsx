"use client";

import Link from "next/link";
import { Button } from "@headlessui/react";
import { MapPin, Settings2, Shield } from "lucide-react";
import {
	deviceTypeLabel,
	formatLastSeen,
	isKdsDevice,
	type ManagedDevice,
} from "../types";

interface DeviceRowProps {
	device: ManagedDevice;
	onManageAccess: (device: ManagedDevice) => void;
}

export default function DeviceRow({ device, onManageAccess }: DeviceRowProps) {
	const label = device.deviceName || `Device ${device.deviceId}`;
	const homeName = device.homeLocation?.name ?? "No home location";

	return (
		<div className="group rounded-2xl bg-lighterBg border-2 border-transparent p-4 sm:p-5 transition-all hover:border-faintWhite">
			<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div className="min-w-0 flex-1">
					<div className="flex flex-wrap items-center gap-2 sm:gap-3">
						<h3 className="text-lg font-semibold text-white truncate">{label}</h3>
						<span
							className={[
								"rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider",
								device.active
									? "bg-emerald-500/15 text-emerald-300"
									: "bg-white/8 text-white/45",
							].join(" ")}
						>
							{device.active ? "Active" : "Inactive"}
						</span>
						<span className="rounded-full bg-white/8 px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-white/50">
							{deviceTypeLabel(device.appSource)}
						</span>
					</div>

					<div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/50">
						<span>#{device.deviceId}</span>
						<span>Last seen {formatLastSeen(device.lastSeen)}</span>
						<span className="inline-flex items-center gap-1.5">
							<MapPin className="h-3.5 w-3.5 shrink-0" />
							{homeName}
						</span>
					</div>
				</div>

				<div className="flex shrink-0 items-center gap-2">
					{isKdsDevice(device) ? (
						<Link
							href={`/devices/${device.deviceId}/settings`}
							className="inline-flex items-center gap-2 rounded-full border border-faintWhite bg-primaryBg px-4 py-2 text-sm font-semibold text-white transition hover:border-white/50"
						>
							<Settings2 className="h-4 w-4" />
							Settings
						</Link>
					) : null}

					<Button
						type="button"
						onClick={() => onManageAccess(device)}
						className="inline-flex items-center gap-2 rounded-full border border-faintWhite/60 bg-transparent px-4 py-2 text-sm font-medium text-white/75 transition hover:border-faintWhite hover:text-white"
					>
						<Shield className="h-4 w-4" />
						Access
					</Button>
				</div>
			</div>
		</div>
	);
}
