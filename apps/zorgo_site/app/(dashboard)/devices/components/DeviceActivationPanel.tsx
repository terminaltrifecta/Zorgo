"use client";

import { useState } from "react";
import { Button } from "@headlessui/react";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { getLocationDisplayName, LocationStore } from "@zorgo";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";

function normalizeActivationCode(value: string): string {
	return value.replace(/\s+/g, "").toUpperCase();
}

interface DeviceActivationPanelProps {
	onApprove: (input: {
		activationCode: string;
		locationId: number;
	}) => Promise<void>;
}

export default function DeviceActivationPanel({ onApprove }: DeviceActivationPanelProps) {
	const locations = LocationStore((state) => state.locations);
	const selectedLocation = LocationStore((state) => state.selectedLocation);
	const availableLocations = locations.filter((l) => l.location_id > 0);

	const [open, setOpen] = useState(false);
	const [activationCode, setActivationCode] = useState("");
	const [locationId, setLocationId] = useState<string>(() => {
		if (selectedLocation?.location_id && selectedLocation.location_id > 0) {
			return String(selectedLocation.location_id);
		}
		return availableLocations[0] ? String(availableLocations[0].location_id) : "";
	});
	const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
	const [message, setMessage] = useState("");

	const handleApprove = async () => {
		const normalizedCode = normalizeActivationCode(activationCode);
		if (!normalizedCode) {
			setStatus("error");
			setMessage("Enter the code shown on the device.");
			return;
		}
		if (!locationId) {
			setStatus("error");
			setMessage("Select a location for the device.");
			return;
		}

		setStatus("submitting");
		setMessage("");
		try {
			await onApprove({
				activationCode: normalizedCode,
				locationId: Number(locationId),
			});
			setStatus("success");
			setMessage("Device approved. It should finish pairing on its own.");
			setActivationCode("");
		} catch (error) {
			setStatus("error");
			setMessage(error instanceof Error ? error.message : "Approval failed");
		}
	};

	return (
		<section className="rounded-2xl border border-white/10 bg-darkerBg/40 overflow-hidden">
			<button
				type="button"
				onClick={() => setOpen((v) => !v)}
				className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-white/[0.02]"
			>
				<div className="flex items-center gap-3 min-w-0">
					<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/8">
						<ShieldCheck className="h-4 w-4 text-white/70" />
					</div>
					<div className="min-w-0">
						<div className="text-sm font-semibold text-white/90">Pair a new device</div>
						<div className="text-sm text-white/45 truncate">
							Enter the code from POS, kiosk, or kitchen display
						</div>
					</div>
				</div>
				<ChevronDown
					className={[
						"h-5 w-5 shrink-0 text-white/40 transition-transform",
						open ? "rotate-180" : "",
					].join(" ")}
				/>
			</button>

			{open ? (
				<div className="border-t border-white/10 px-5 py-5 sm:px-6 sm:py-6 space-y-4">
					<div className="grid gap-4 sm:grid-cols-[1fr_minmax(0,14rem)]">
						<div className="space-y-2">
							<label className="text-sm font-medium text-white/60">Activation code</label>
							<input
								value={activationCode}
								onChange={(e) =>
									setActivationCode(normalizeActivationCode(e.target.value))
								}
								placeholder="AB12CD34"
								className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-3.5 text-lg font-semibold tracking-[0.18em] text-white uppercase outline-none placeholder:text-white/25 focus:border-faintWhite transition-colors"
								autoCapitalize="characters"
								autoCorrect="off"
								spellCheck={false}
							/>
						</div>

						<div className="space-y-2">
							<label className="text-sm font-medium text-white/60">Home location</label>
							<Select value={locationId} onValueChange={setLocationId}>
								<SelectTrigger className="h-[52px] rounded-xl border-faintWhite bg-lighterBg text-white">
									<SelectValue placeholder="Select location" />
								</SelectTrigger>
								<SelectContent className="border-faintWhite bg-darkerBg text-white">
									{availableLocations.map((location) => (
										<SelectItem
											key={location.location_id}
											value={String(location.location_id)}
										>
											{getLocationDisplayName(location)}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					</div>

					<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
						<p className="text-sm text-white/40">
							Codes expire after 15 minutes. This becomes the device&apos;s fixed home location.
						</p>
						<Button
							onClick={() => void handleApprove()}
							disabled={status === "submitting" || availableLocations.length === 0}
							className={[
								"shrink-0 rounded-full px-5 py-2.5 font-semibold transition-all",
								status === "submitting" || availableLocations.length === 0
									? "bg-white/20 text-white/50 cursor-not-allowed"
									: "bg-white text-primaryBg hover:opacity-90",
							].join(" ")}
						>
							{status === "submitting" ? "Approving…" : "Approve device"}
						</Button>
					</div>

					{message ? (
						<div
							className={[
								"rounded-xl border px-4 py-3 text-sm",
								status === "success"
									? "border-emerald-400/40 bg-emerald-500/10 text-emerald-100"
									: status === "error"
										? "border-red-400/40 bg-red-500/10 text-red-100"
										: "border-faintWhite bg-white/5 text-white/70",
							].join(" ")}
						>
							{message}
						</div>
					) : null}
				</div>
			) : null}
		</section>
	);
}
