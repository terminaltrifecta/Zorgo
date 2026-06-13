"use client";

import { Fragment, useState } from "react";
import {
	Dialog,
	DialogPanel,
	Transition,
	TransitionChild,
} from "@headlessui/react";
import { Button } from "@headlessui/react";
import { MapPin, X } from "lucide-react";
import { getLocationDisplayName } from "@zorgo";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import type { ManagedDevice, ManagedLocation } from "./DeviceRow";

interface DeviceAccessModalProps {
	device: ManagedDevice | null;
	locations: ManagedLocation[];
	onClose: () => void;
	onGrant: (deviceId: number, locationId: number) => Promise<void>;
	onRevoke: (deviceId: number, locationId: number) => Promise<void>;
}

export default function DeviceAccessModal({
	device,
	locations,
	onClose,
	onGrant,
	onRevoke,
}: DeviceAccessModalProps) {
	const isOpen = !!device;
	const availableLocations = locations.filter((l) => l.location_id > 0);

	const [grantLocationId, setGrantLocationId] = useState<string>("");
	const [status, setStatus] = useState<"idle" | "loading">("idle");
	const [message, setMessage] = useState("");

	// Filter locations device does NOT already have
	const grantableLocations = availableLocations.filter(
		(l) => !device?.accessLocations.some((al) => al.location_id === l.location_id),
	);

	const handleGrant = async () => {
		if (!device || !grantLocationId) return;
		setStatus("loading");
		setMessage("");
		try {
			await onGrant(device.deviceId, Number(grantLocationId));
			setGrantLocationId("");
		} catch (error) {
			setMessage(error instanceof Error ? error.message : "Grant failed");
		} finally {
			setStatus("idle");
		}
	};

	const handleRevoke = async (locationId: number) => {
		if (!device) return;
		setStatus("loading");
		setMessage("");
		try {
			await onRevoke(device.deviceId, locationId);
		} catch (error) {
			setMessage(error instanceof Error ? error.message : "Revoke failed");
		} finally {
			setStatus("idle");
		}
	};

	return (
		<Transition show={isOpen} as={Fragment}>
			<Dialog as="div" className="relative z-50" onClose={onClose}>
				<TransitionChild
					as={Fragment}
					enter="ease-out duration-200"
					enterFrom="opacity-0"
					enterTo="opacity-100"
					leave="ease-in duration-150"
					leaveFrom="opacity-100"
					leaveTo="opacity-0"
				>
					<div className="fixed inset-0 bg-black/60 backdrop-blur-sm" />
				</TransitionChild>

				<div className="fixed inset-0 overflow-y-auto">
					<div className="flex min-h-full items-center justify-center p-4 text-center sm:p-0">
						<TransitionChild
							as={Fragment}
							enter="ease-out duration-200"
							enterFrom="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
							enterTo="opacity-100 translate-y-0 sm:scale-100"
							leave="ease-in duration-150"
							leaveFrom="opacity-100 translate-y-0 sm:scale-100"
							leaveTo="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
						>
							<DialogPanel className="relative w-full max-w-lg transform overflow-hidden rounded-3xl bg-primaryBg border border-faintWhite p-6 text-left align-middle shadow-xl transition-all sm:my-8 sm:p-8">
								{device && (
									<>
										<div className="flex items-start justify-between">
											<div>
												<h3 className="text-xl font-semibold text-white">
													Manage Device Access
												</h3>
												<p className="mt-1 text-sm text-white/50">
													{device.deviceName || `Device ${device.deviceId}`}
												</p>
											</div>
											<button
												type="button"
												onClick={onClose}
												className="rounded-full bg-white/5 p-2 text-white/50 transition hover:bg-white/10 hover:text-white"
											>
												<X className="h-5 w-5" />
											</button>
										</div>

										<div className="mt-6 space-y-6">
											{/* Accessible Locations */}
											<div>
												<div className="text-xs font-medium uppercase tracking-wider text-white/45">
													Accessible locations
												</div>
												<div className="mt-3 flex flex-wrap gap-2">
													{device.accessLocations.map((loc) => {
														const isHome =
															loc.location_id === device.homeLocation?.location_id;

														return (
															<div
																key={loc.location_id}
																className={[
																	"inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-all",
																	isHome
																		? "border-emerald-500/20 bg-emerald-500/10 text-emerald-100"
																		: "border-faintWhite bg-darkerBg text-white/80",
																].join(" ")}
															>
																<MapPin className="h-3.5 w-3.5 opacity-60" />
																<span>{loc.name}</span>
																{!isHome && (
																	<button
																		type="button"
																		onClick={() => handleRevoke(loc.location_id)}
																		disabled={status === "loading"}
																		className="ml-1 rounded-full p-0.5 text-white/40 hover:bg-white/10 hover:text-red-400 disabled:opacity-50"
																	>
																		<X className="h-3.5 w-3.5" />
																	</button>
																)}
															</div>
														);
													})}
												</div>
											</div>

											<hr className="border-faintWhite" />

											{/* Grant Access */}
											<div className="space-y-3">
												<div className="text-xs font-medium uppercase tracking-wider text-white/45">
													Grant new location
												</div>
												{grantableLocations.length > 0 ? (
													<div className="flex flex-col gap-3 sm:flex-row">
														<Select
															value={grantLocationId}
															onValueChange={setGrantLocationId}
														>
															<SelectTrigger className="h-[42px] flex-1 rounded-xl border-faintWhite bg-darkerBg text-white">
																<SelectValue placeholder="Select location" />
															</SelectTrigger>
															<SelectContent className="border-faintWhite bg-primaryBg text-white">
																{grantableLocations.map((l) => (
																	<SelectItem
																		key={l.location_id}
																		value={String(l.location_id)}
																	>
																		{getLocationDisplayName(l)}
																	</SelectItem>
																))}
															</SelectContent>
														</Select>
														<Button
															onClick={() => void handleGrant()}
															disabled={!grantLocationId || status === "loading"}
															className="rounded-xl bg-white px-5 py-2 font-semibold text-primaryBg transition hover:opacity-90 disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-white/50"
														>
															{status === "loading" ? "Granting..." : "Grant"}
														</Button>
													</div>
												) : (
													<div className="rounded-xl border border-dashed border-faintWhite p-4 text-center text-sm text-white/50">
														This device already has access to all your locations.
													</div>
												)}
											</div>

											{message && (
												<div className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
													{message}
												</div>
											)}
										</div>
									</>
								)}
							</DialogPanel>
						</TransitionChild>
					</div>
				</div>
			</Dialog>
		</Transition>
	);
}
