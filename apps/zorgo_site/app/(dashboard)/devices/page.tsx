"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@headlessui/react";
import { CheckCircle2, ShieldCheck, TabletSmartphone } from "lucide-react";
import {
	API_BASE_URL,
	AuthStore,
	LocationStore,
	getLocationDisplayName,
} from "@zorgo";
import supabase from "@/lib/supabase";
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

export default function DevicesPage() {
	const user = AuthStore((state) => state.user);
	const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);
	const locations = LocationStore((state) => state.locations);
	const selectedLocation = LocationStore((state) => state.selectedLocation);

	const availableLocations = useMemo(
		() => locations.filter((location) => location.location_id > 0),
		[locations],
	);

	const [activationCode, setActivationCode] = useState("");
	const [locationId, setLocationId] = useState<string>("");
	const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
	const [message, setMessage] = useState<string>("");

	useEffect(() => {
		if (locationId) {
			return;
		}

		if (selectedLocation?.location_id && selectedLocation.location_id > 0) {
			setLocationId(String(selectedLocation.location_id));
			return;
		}

		if (availableLocations[0]?.location_id) {
			setLocationId(String(availableLocations[0].location_id));
		}
	}, [availableLocations, locationId, selectedLocation]);

	const handleApprove = async () => {
		const normalizedCode = normalizeActivationCode(activationCode);
		if (!normalizedCode) {
			setStatus("error");
			setMessage("Enter the activation code shown on the POS or kiosk.");
			return;
		}

		if (!locationId) {
			setStatus("error");
			setMessage("Select the location that should own this device.");
			return;
		}

		setStatus("submitting");
		setMessage("");

		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();
			const token = session?.access_token;
			if (!token) {
				throw new Error("You are not authenticated");
			}

			const response = await fetch(`${API_BASE_URL}/device-auth/activate/approve`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${token}`,
				},
				body: JSON.stringify({
					activationCode: normalizedCode,
					locationId: Number(locationId),
				}),
			});

			const body = await response.json().catch(() => ({}));
			if (!response.ok) {
				throw new Error(body.error ?? `Approval failed (${response.status})`);
			}

			setStatus("success");
			setMessage(
				`Device approved for ${
					availableLocations.find((location) => String(location.location_id) === locationId)?.name ??
					"the selected location"
				}. The device should finish activation on its own.`,
			);
			setActivationCode("");
		} catch (error) {
			setStatus("error");
			setMessage(error instanceof Error ? error.message : "Approval failed");
		}
	};

	if (!user) {
		return (
			<div className="min-h-screen bg-darkerBg text-white flex items-center justify-center p-6">
				<div className="w-full max-w-lg rounded-2xl border border-faintWhite bg-primaryBg p-6 sm:p-8 shadow-lg">
					<div className="text-2xl font-semibold tracking-tight">
						Device Approval
					</div>
					<p className="mt-2 text-white/60">
						Sign in with Google to approve a POS or kiosk activation code.
					</p>
					<Button
						onClick={() => signInWithGoogle()}
						className="mt-6 w-full justify-center rounded-full bg-white px-6 py-3 font-semibold text-primaryBg transition-all hover:opacity-90"
					>
						Log in
					</Button>
				</div>
			</div>
		);
	}

	return (
		<div className="w-full min-h-screen bg-primaryBg text-white -mx-4 sm:-mx-6 lg:-mx-8 -my-4 sm:-my-6 lg:-my-8 px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-10">
			<div className="flex flex-col gap-2">
				<div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
					<TabletSmartphone className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
					Device Approval
				</div>
				<div className="text-white/60 max-w-2xl">
					Enter the activation code currently shown on the POS or kiosk screen,
					then choose the location that device should belong to.
				</div>
			</div>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)]">
				<div className="rounded-3xl border border-faintWhite bg-darkerBg p-6 sm:p-8 shadow-lg">
					<div className="flex items-center gap-3 text-white/80">
						<ShieldCheck className="h-5 w-5" />
						<span className="text-sm font-medium uppercase tracking-[0.24em]">
							Approve Activation
						</span>
					</div>

					<div className="mt-6 space-y-5">
						<div className="space-y-2">
							<label className="text-sm font-medium text-white/70">
								Activation code
							</label>
							<input
								value={activationCode}
								onChange={(event) =>
									setActivationCode(normalizeActivationCode(event.target.value))
								}
								placeholder="AB12CD34"
								className="w-full rounded-xl border-2 border-transparent bg-lighterBg p-4 text-lg font-semibold tracking-[0.2em] text-white uppercase outline-none transition-colors placeholder:text-white/25 focus:border-faintWhite"
								autoCapitalize="characters"
								autoCorrect="off"
								spellCheck={false}
							/>
						</div>

						<div className="space-y-2">
							<label className="text-sm font-medium text-white/70">
								Assign to location
							</label>
							<Select value={locationId} onValueChange={setLocationId}>
								<SelectTrigger className="h-12 rounded-xl border-faintWhite bg-lighterBg text-white">
									<SelectValue placeholder="Select a location" />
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

						<Button
							onClick={handleApprove}
							disabled={status === "submitting" || availableLocations.length === 0}
							className={[
								"w-full rounded-full px-5 py-3 font-semibold shadow-lg transition-all",
								status === "submitting" || availableLocations.length === 0
									? "bg-white/20 text-white/50 cursor-not-allowed"
									: "bg-white text-primaryBg hover:opacity-90",
							].join(" ")}
						>
							{status === "submitting" ? "Approving..." : "Approve Device"}
						</Button>

						{message ? (
							<div
								className={[
									"rounded-2xl border px-4 py-3 text-sm",
									status === "success"
										? "border-emerald-400/40 bg-emerald-500/10 text-emerald-100"
										: "border-red-400/40 bg-red-500/10 text-red-100",
								].join(" ")}
							>
								{message}
							</div>
						) : null}
					</div>
				</div>

				<div className="rounded-3xl border border-faintWhite bg-primaryBg/60 p-6 sm:p-8">
					<div className="flex items-center gap-3 text-white/85">
						<CheckCircle2 className="h-5 w-5" />
						<h2 className="text-xl font-semibold">How It Works</h2>
					</div>
					<div className="mt-5 space-y-4 text-white/65">
						<p>1. Open the POS or kiosk and tap re-activate device.</p>
						<p>2. Read the 8-character activation code shown on that screen.</p>
						<p>3. Enter the code here and assign the device to a location.</p>
						<p>4. Wait a few seconds. The device should detect approval and finish logging itself in.</p>
					</div>

					<div className="mt-8 rounded-2xl border border-faintWhite bg-darkerBg/70 p-5 text-sm text-white/60">
						<div className="font-semibold text-white/80">Notes</div>
						<div className="mt-3 space-y-2">
							<p>Activation codes expire after 15 minutes.</p>
							<p>You can only approve devices for locations you already have access to.</p>
							<p>If a code fails, generate a fresh one on the device and try again.</p>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
