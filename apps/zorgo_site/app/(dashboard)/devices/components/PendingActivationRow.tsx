"use client";

import { useState, useEffect } from "react";
import { Button } from "@headlessui/react";
import { Clock, Loader2 } from "lucide-react";
import { intervalToDuration, isPast } from "date-fns";
import { getLocationDisplayName, LocationStore } from "@zorgo";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { deviceTypeLabel } from "./DeviceRow";
import type { PendingActivation } from "../lib/devicesApi";

function timeRemaining(expiresAt: string, now: Date): string {
	const end = new Date(expiresAt);
	if (isPast(end)) return "Expired";
	const { minutes = 0, seconds = 0 } = intervalToDuration({ start: now, end });
	return minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
}

interface Props {
	activation: PendingActivation;
	onApprove: (requestId: string, locationId: number) => Promise<void>;
}

export default function PendingActivationRow({ activation, onApprove }: Props) {
	const locations = LocationStore((state) => state.locations);
	const selectedLocation = LocationStore((state) => state.selectedLocation);
	const availableLocations = locations.filter((l) => l.location_id > 0);

	const [now, setNow] = useState(() => new Date());
	useEffect(() => {
		const id = setInterval(() => setNow(new Date()), 1_000);
		return () => clearInterval(id);
	}, []);

	const [expanded, setExpanded] = useState(false);
	const [locationId, setLocationId] = useState<string>(
		() => String(selectedLocation?.location_id || availableLocations[0]?.location_id || ""),
	);
	const [status, setStatus] = useState<"idle" | "submitting" | "error">("idle");
	const [error, setError] = useState("");

	const handleApprove = async () => {
		if (!locationId) {
			setStatus("error");
			setError("Select a location.");
			return;
		}
		setStatus("submitting");
		setError("");
		try {
			await onApprove(activation.requestId, Number(locationId));
			setStatus("idle");
		} catch (err) {
			setStatus("error");
			setError(err instanceof Error ? err.message : "Approval failed");
		}
	};

	return (
		<div className="rounded-2xl bg-lighterBg border-2 border-amber-400/20 p-4">
			<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
				<div className="min-w-0 flex-1">
					<div className="flex flex-wrap items-center gap-2">
						<h3 className="text-lg font-semibold text-white truncate">{activation.deviceName || "Unknown device"}</h3>
						<span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-medium uppercase tracking-wider text-amber-300">
							Pending
						</span>
						{activation.appSource ? (
							<span className="rounded-full bg-white/8 px-3 py-1 text-xs uppercase tracking-wider text-white/50">
								{deviceTypeLabel(activation.appSource)}
							</span>
						) : null}
					</div>
					<div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-white/50">
						<span className="font-mono tracking-widest text-white/70">{activation.activationCode}</span>
						<span className="inline-flex items-center gap-1">
							<Clock className="h-4 w-4 shrink-0" />
							{timeRemaining(activation.expiresAt, now)}
						</span>
					</div>
				</div>

				<Button
					type="button"
					onClick={() => setExpanded((v) => !v)}
					className="shrink-0 rounded-full border border-amber-400/30 bg-amber-400/10 px-4 py-2 text-sm font-semibold text-amber-300 transition hover:bg-amber-400/20"
				>
					{expanded ? "Cancel" : "Approve →"}
				</Button>
			</div>

			{expanded ? (
				<div className="mt-4 border-t border-white/10 pt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
					<div className="flex-1 space-y-2">
						<label className="text-sm font-medium text-white/60">Home location</label>
						<Select value={locationId} onValueChange={setLocationId}>
							<SelectTrigger className="h-11 rounded-xl border-faintWhite bg-primaryBg text-white">
								<SelectValue placeholder="Select location" />
							</SelectTrigger>
							<SelectContent className="border-faintWhite bg-darkerBg text-white">
								{availableLocations.map((location) => (
									<SelectItem key={location.location_id} value={String(location.location_id)}>
										{getLocationDisplayName(location)}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					<Button
						onClick={() => void handleApprove()}
						disabled={status === "submitting" || availableLocations.length === 0}
						className="shrink-0 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-primaryBg transition hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
					>
						{status === "submitting" ? (
							<>
								<Loader2 className="h-4 w-4 animate-spin" />
								Approving…
							</>
						) : "Confirm approval"}
					</Button>
				</div>
			) : null}

			{error && expanded ? (
				<p className="mt-2 text-sm text-red-300">{error}</p>
			) : null}
		</div>
	);
}
