"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@headlessui/react";
import {
	CheckCircle2,
	MapPin,
	Plus,
	ShieldCheck,
	TabletSmartphone,
	X,
} from "lucide-react";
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

type ManagedLocation = {
	location_id: number;
	franchise_id: number;
	name: string;
};

type ManagedDevice = {
	deviceId: number;
	deviceName: string | null;
	active: boolean;
	androidId: string;
	lastSeen: string | null;
	appSource: string | null;
	authUserId: string | null;
	homeLocation: ManagedLocation | null;
	accessLocations: ManagedLocation[];
};

function normalizeActivationCode(value: string): string {
	return value.replace(/\s+/g, "").toUpperCase();
}

function formatLastSeen(value: string | null): string {
	if (!value) {
		return "Never reported";
	}

	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return value;
	}

	return date.toLocaleString();
}

async function getAccessToken(): Promise<string> {
	const {
		data: { session },
	} = await supabase.auth.getSession();
	const token = session?.access_token;

	if (!token) {
		throw new Error("You are not authenticated");
	}

	return token;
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
	const [activationLocationId, setActivationLocationId] = useState<string>("");
	const [activationStatus, setActivationStatus] = useState<
		"idle" | "submitting" | "success" | "error"
	>("idle");
	const [activationMessage, setActivationMessage] = useState<string>("");

	const [devices, setDevices] = useState<ManagedDevice[]>([]);
	const [devicesStatus, setDevicesStatus] = useState<
		"idle" | "loading" | "ready" | "error"
	>("idle");
	const [devicesMessage, setDevicesMessage] = useState<string>("");
	const [deviceActionKey, setDeviceActionKey] = useState<string | null>(null);
	const [deviceDraftLocations, setDeviceDraftLocations] = useState<
		Record<number, string>
	>({});

	useEffect(() => {
		if (activationLocationId) {
			return;
		}

		if (selectedLocation?.location_id && selectedLocation.location_id > 0) {
			setActivationLocationId(String(selectedLocation.location_id));
			return;
		}

		if (availableLocations[0]?.location_id) {
			setActivationLocationId(String(availableLocations[0].location_id));
		}
	}, [availableLocations, activationLocationId, selectedLocation]);

	const loadDevices = async () => {
		setDevicesStatus("loading");
		setDevicesMessage("");

		try {
			const token = await getAccessToken();
			const response = await fetch(`${API_BASE_URL}/device-auth/devices`, {
				headers: {
					Authorization: `Bearer ${token}`,
				},
			});
			const body = await response.json().catch(() => ({}));

			if (!response.ok) {
				throw new Error(body.error ?? `Failed to load devices (${response.status})`);
			}

			const nextDevices = (body.devices ?? []) as ManagedDevice[];
			setDevices(nextDevices);
			setDevicesStatus("ready");
			setDeviceDraftLocations((current) => {
				const next = { ...current };
				for (const device of nextDevices) {
					if (!next[device.deviceId]) {
						const nextLocation = availableLocations.find(
							(location) =>
								!device.accessLocations.some(
									(accessLocation) =>
										accessLocation.location_id === location.location_id,
								),
						);
						next[device.deviceId] = nextLocation
							? String(nextLocation.location_id)
							: "";
					}
				}
				return next;
			});
		} catch (error) {
			setDevices([]);
			setDevicesStatus("error");
			setDevicesMessage(
				error instanceof Error ? error.message : "Failed to load devices",
			);
		}
	};

	useEffect(() => {
		if (!user) {
			return;
		}

		void loadDevices();
	}, [user]);

	useEffect(() => {
		if (devices.length === 0 || availableLocations.length === 0) {
			return;
		}

		setDeviceDraftLocations((current) => {
			const next = { ...current };
			for (const device of devices) {
				const currentLocationId = Number(next[device.deviceId]);
				const currentStillAvailable =
					currentLocationId > 0 &&
					availableLocations.some(
						(location) =>
							location.location_id === currentLocationId &&
							!device.accessLocations.some(
								(accessLocation) =>
									accessLocation.location_id === location.location_id,
							),
					);

				if (currentStillAvailable) {
					continue;
				}

				const fallbackLocation = availableLocations.find(
					(location) =>
						!device.accessLocations.some(
							(accessLocation) =>
								accessLocation.location_id === location.location_id,
						),
				);

				next[device.deviceId] = fallbackLocation
					? String(fallbackLocation.location_id)
					: "";
			}
			return next;
		});
	}, [availableLocations, devices]);

	const handleApprove = async () => {
		const normalizedCode = normalizeActivationCode(activationCode);
		if (!normalizedCode) {
			setActivationStatus("error");
			setActivationMessage("Enter the activation code shown on the POS or kiosk.");
			return;
		}

		if (!activationLocationId) {
			setActivationStatus("error");
			setActivationMessage(
				"Select a location this device should be allowed to access.",
			);
			return;
		}

		setActivationStatus("submitting");
		setActivationMessage("");

		try {
			const token = await getAccessToken();
			const response = await fetch(`${API_BASE_URL}/device-auth/activate/approve`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${token}`,
				},
				body: JSON.stringify({
					activationCode: normalizedCode,
					locationId: Number(activationLocationId),
				}),
			});

			const body = await response.json().catch(() => ({}));
			if (!response.ok) {
				throw new Error(body.error ?? `Approval failed (${response.status})`);
			}

			setActivationStatus("success");
			setActivationMessage(
				`Device approved with access to ${
					availableLocations.find(
						(location) =>
							String(location.location_id) === activationLocationId,
					)?.name ?? "the selected location"
				}. The device should finish activation on its own.`,
			);
			setActivationCode("");
			await loadDevices();
		} catch (error) {
			setActivationStatus("error");
			setActivationMessage(
				error instanceof Error ? error.message : "Approval failed",
			);
		}
	};

	const handleGrantAccess = async (device: ManagedDevice) => {
		const locationId = Number(deviceDraftLocations[device.deviceId]);
		if (!locationId) {
			setDevicesMessage("Choose a location to grant.");
			return;
		}

		setDeviceActionKey(`grant-${device.deviceId}`);
		setDevicesMessage("");

		try {
			const token = await getAccessToken();
			const response = await fetch(
				`${API_BASE_URL}/device-auth/devices/${device.deviceId}/access`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${token}`,
					},
					body: JSON.stringify({ locationId }),
				},
			);
			const body = await response.json().catch(() => ({}));

			if (!response.ok) {
				throw new Error(body.error ?? `Grant failed (${response.status})`);
			}

			await loadDevices();
		} catch (error) {
			setDevicesMessage(error instanceof Error ? error.message : "Grant failed");
		} finally {
			setDeviceActionKey(null);
		}
	};

	const handleRevokeAccess = async (deviceId: number, locationId: number) => {
		setDeviceActionKey(`revoke-${deviceId}-${locationId}`);
		setDevicesMessage("");

		try {
			const token = await getAccessToken();
			const response = await fetch(
				`${API_BASE_URL}/device-auth/devices/${deviceId}/access/${locationId}`,
				{
					method: "DELETE",
					headers: {
						Authorization: `Bearer ${token}`,
					},
				},
			);
			const body = await response.json().catch(() => ({}));

			if (!response.ok) {
				throw new Error(body.error ?? `Revoke failed (${response.status})`);
			}

			await loadDevices();
		} catch (error) {
			setDevicesMessage(error instanceof Error ? error.message : "Revoke failed");
		} finally {
			setDeviceActionKey(null);
		}
	};

	if (!user) {
		return (
			<div className="min-h-screen bg-darkerBg text-white flex items-center justify-center p-6">
				<div className="w-full max-w-lg rounded-2xl border border-faintWhite bg-primaryBg p-6 sm:p-8 shadow-lg">
					<div className="text-2xl font-semibold tracking-tight">
						Device Management
					</div>
					<p className="mt-2 text-white/60">
						Sign in with Google to approve devices and manage their location access.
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
					Device Management
				</div>
				<div className="text-white/60 max-w-3xl">
					Approve new POS and kiosk devices, then manage which locations each
					device can access. Home location stays fixed after first approval;
					additional locations are granted through device permissions.
				</div>
			</div>

			<div className="grid gap-6 xl:grid-cols-[minmax(0,520px)_minmax(0,1fr)]">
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
								Grant access to location
							</label>
							<Select
								value={activationLocationId}
								onValueChange={setActivationLocationId}
							>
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
							disabled={
								activationStatus === "submitting" ||
								availableLocations.length === 0
							}
							className={[
								"w-full rounded-full px-5 py-3 font-semibold shadow-lg transition-all",
								activationStatus === "submitting" ||
								availableLocations.length === 0
									? "bg-white/20 text-white/50 cursor-not-allowed"
									: "bg-white text-primaryBg hover:opacity-90",
							].join(" ")}
						>
							{activationStatus === "submitting"
								? "Approving..."
								: "Approve Device"}
						</Button>

						{activationMessage ? (
							<div
								className={[
									"rounded-2xl border px-4 py-3 text-sm",
									activationStatus === "success"
										? "border-emerald-400/40 bg-emerald-500/10 text-emerald-100"
										: "border-red-400/40 bg-red-500/10 text-red-100",
								].join(" ")}
							>
								{activationMessage}
							</div>
						) : null}
					</div>
				</div>

				<div className="rounded-3xl border border-faintWhite bg-primaryBg/60 p-6 sm:p-8">
					<div className="flex items-center gap-3 text-white/85">
						<CheckCircle2 className="h-5 w-5" />
						<h2 className="text-xl font-semibold">Workflow</h2>
					</div>
					<div className="mt-5 space-y-4 text-white/65">
						<p>1. Trigger re-activate device on the POS or kiosk.</p>
						<p>2. Enter the 8-character code shown on the device.</p>
						<p>3. Choose the first location the device should be allowed to access.</p>
						<p>4. Use the device list below to add or remove more locations later.</p>
					</div>

					<div className="mt-8 rounded-2xl border border-faintWhite bg-darkerBg/70 p-5 text-sm text-white/60">
						<div className="font-semibold text-white/80">Notes</div>
						<div className="mt-3 space-y-2">
							<p>Activation codes expire after 15 minutes.</p>
							<p>You can only manage devices for locations you already have access to.</p>
							<p>The first approved location becomes the device home location and cannot be removed here.</p>
							<p>Additional locations are normal permission grants for the device auth user.</p>
						</div>
					</div>
				</div>
			</div>

			<div className="rounded-[2rem] border border-faintWhite bg-darkerBg p-6 sm:p-8 shadow-lg">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
					<div>
						<div className="text-sm font-medium uppercase tracking-[0.24em] text-white/55">
							Managed Devices
						</div>
						<div className="mt-2 text-2xl font-semibold">
							Location access by device
						</div>
						<div className="mt-2 max-w-2xl text-white/60">
							Each device keeps one home location and can be granted extra locations
							through the same permission model used by regular users.
						</div>
					</div>

					<Button
						onClick={() => void loadDevices()}
						disabled={devicesStatus === "loading"}
						className="rounded-full border border-faintWhite px-4 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:text-white/40"
					>
						{devicesStatus === "loading" ? "Refreshing..." : "Refresh devices"}
					</Button>
				</div>

				{devicesMessage ? (
					<div className="mt-5 rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
						{devicesMessage}
					</div>
				) : null}

				{devicesStatus === "loading" && devices.length === 0 ? (
					<div className="mt-8 text-white/55">Loading devices...</div>
				) : null}

				{devicesStatus !== "loading" && devices.length === 0 ? (
					<div className="mt-8 rounded-3xl border border-dashed border-faintWhite bg-primaryBg/40 p-8 text-white/60">
						No approved device-auth devices are visible for your current location access yet.
					</div>
				) : null}

				{devices.length > 0 ? (
					<div className="mt-8 grid gap-5">
						{devices.map((device) => {
							const availableGrantLocations = availableLocations.filter(
								(location) =>
									!device.accessLocations.some(
										(accessLocation) =>
											accessLocation.location_id === location.location_id,
									),
							);
							const selectedGrantLocation =
								deviceDraftLocations[device.deviceId] ??
								(availableGrantLocations[0]
									? String(availableGrantLocations[0].location_id)
									: "");

							return (
								<div
									key={device.deviceId}
									className="rounded-3xl border border-faintWhite bg-primaryBg/40 p-5 sm:p-6"
								>
									<div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
										<div className="min-w-0">
											<div className="flex flex-wrap items-center gap-3">
												<div className="text-xl font-semibold">
													{device.deviceName || `Device ${device.deviceId}`}
												</div>
												<div
													className={[
														"rounded-full px-3 py-1 text-xs font-medium uppercase tracking-[0.18em]",
														device.active
															? "bg-emerald-500/15 text-emerald-200"
															: "bg-white/10 text-white/55",
													].join(" ")}
												>
													{device.active ? "Active" : "Inactive"}
												</div>
												<div className="rounded-full bg-white/8 px-3 py-1 text-xs uppercase tracking-[0.18em] text-white/55">
													{device.appSource || "unknown"}
												</div>
											</div>

											<div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/60">
												<div>Device ID: {device.deviceId}</div>
												<div>Last seen: {formatLastSeen(device.lastSeen)}</div>
												<div>Email: {`device-${device.deviceId}@zorgotech.internal`}</div>
											</div>
										</div>

										<div className="min-w-0 xl:w-[22rem]">
											<div className="text-xs font-medium uppercase tracking-[0.18em] text-white/45">
												Home location
											</div>
											<div className="mt-2 rounded-2xl border border-faintWhite bg-darkerBg/70 px-4 py-3">
												<div className="flex items-center gap-2 text-white/85">
													<MapPin className="h-4 w-4 text-white/50" />
													<span className="font-medium">
														{device.homeLocation
															? device.homeLocation.name
															: "Unresolved location"}
													</span>
												</div>
												<div className="mt-1 text-sm text-white/50">
													This stays fixed after first approval.
												</div>
											</div>
										</div>
									</div>

									<div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
										<div>
											<div className="text-xs font-medium uppercase tracking-[0.18em] text-white/45">
												Accessible locations
											</div>
											<div className="mt-3 flex flex-wrap gap-3">
												{device.accessLocations.map((location) => {
													const isHome =
														location.location_id ===
														device.homeLocation?.location_id;
													const revokeKey = `revoke-${device.deviceId}-${location.location_id}`;

													return (
														<div
															key={location.location_id}
															className="flex items-center gap-2 rounded-full border border-faintWhite bg-darkerBg/70 px-4 py-2 text-sm text-white/85"
														>
															<span>{location.name}</span>
															{isHome ? (
																<span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-white/55">
																	Home
																</span>
															) : (
																<button
																	type="button"
																	onClick={() =>
																		void handleRevokeAccess(
																			device.deviceId,
																			location.location_id,
																		)
																	}
																	disabled={deviceActionKey === revokeKey}
																	className="rounded-full p-1 text-white/45 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:text-white/20"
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

										<div className="rounded-3xl border border-faintWhite bg-darkerBg/70 p-4">
											<div className="text-xs font-medium uppercase tracking-[0.18em] text-white/45">
												Grant another location
											</div>
											<div className="mt-3 space-y-3">
													<Select
													value={selectedGrantLocation || undefined}
													onValueChange={(value) =>
														setDeviceDraftLocations((current) => ({
															...current,
															[device.deviceId]: value,
														}))
													}
												>
													<SelectTrigger className="h-11 rounded-xl border-faintWhite bg-primaryBg/70 text-white">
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
													onClick={() => void handleGrantAccess(device)}
													disabled={
														availableGrantLocations.length === 0 ||
														deviceActionKey === `grant-${device.deviceId}`
													}
													className="flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 font-semibold text-primaryBg transition hover:opacity-90 disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-white/45"
												>
													<Plus className="h-4 w-4" />
													{deviceActionKey === `grant-${device.deviceId}`
														? "Granting..."
														: "Grant access"}
												</Button>

												{availableGrantLocations.length === 0 ? (
													<div className="text-sm text-white/45">
														No additional locations available within your access.
													</div>
												) : null}
											</div>
										</div>
									</div>
								</div>
							);
						})}
					</div>
				) : null}
			</div>
		</div>
	);
}
