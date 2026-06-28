"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@headlessui/react";
import { RefreshCw, TabletSmartphone } from "lucide-react";
import { apiFetch } from "@zorgo/universal/utils/api";
import { API_BASE_URL, AuthStore, LocationStore, getLocationDisplayName } from "@zorgo";
import DeviceActivationPanel from "./components/DeviceActivationPanel";
import DeviceRow from "./components/DeviceRow";
import DeviceAccessModal from "./components/DeviceAccessModal";
import PendingActivationRow from "./components/PendingActivationRow";
import type { ManagedDevice } from "./components/DeviceRow";
import { confirmDeleteDevice } from "./lib/confirmDeleteDevice";
import { fetchManagedDevices, fetchPendingActivations } from "./lib/devicesApi";
import type { PendingActivation } from "./lib/devicesApi";

export default function DevicesPage() {
	const user = AuthStore((state) => state.user);
	const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);
	const locations = LocationStore((state) => state.locations);
	const selectedLocation = LocationStore((state) => state.selectedLocation);
	const locationId = selectedLocation?.location_id;
	const hasValidLocation = locationId != null && locationId > 0;

	const [devices, setDevices] = useState<ManagedDevice[]>([]);
	const [pending, setPending] = useState<PendingActivation[]>([]);
	const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
	const [message, setMessage] = useState("");

	const [modalDevice, setModalDevice] = useState<ManagedDevice | null>(null);
	const modalDeviceRef = useRef<ManagedDevice | null>(null);

	useEffect(() => {
		modalDeviceRef.current = modalDevice;
	}, [modalDevice]);

	const loadDevices = useCallback(async () => {
		setStatus("loading");
		setMessage("");
		try {
			const nextDevices = await fetchManagedDevices();
			setDevices(nextDevices);
			setStatus("ready");

			const openModalDevice = modalDeviceRef.current;
			if (openModalDevice) {
				const updatedDevice = nextDevices.find(
					(d) => d.deviceId === openModalDevice.deviceId,
				);
				setModalDevice(updatedDevice ?? null);
			}
		} catch (error) {
			setDevices([]);
			setStatus("error");
			setMessage(error instanceof Error ? error.message : "Failed to load devices");
		}
	}, []);

	const loadPending = useCallback(async () => {
		try {
			setPending(await fetchPendingActivations());
		} catch {
			// non-critical — silently ignore, will retry on next interval
		}
	}, []);

	// Initial load + 5s poll for pending activations
	useEffect(() => {
		if (user) void loadDevices();
	}, [user, loadDevices, locationId]);

	const locationDevices = useMemo(() => {
		if (!hasValidLocation || !locationId) return [];
		return devices.filter((device) =>
			device.accessLocations.some((loc) => loc.location_id === locationId),
		);
	}, [devices, hasValidLocation, locationId]);

	const handleApprove = async (input: {
		activationCode?: string;
		requestId?: string;
		locationId: number;
	}) => {
		const response = await apiFetch("/device-auth/activate/approve", {
			method: "POST",
			body: JSON.stringify({
				...(input.requestId ? { requestId: input.requestId } : { activationCode: input.activationCode }),
				locationId: input.locationId,
			}),
		});
		const body = await response.json().catch(() => ({}));
		if (!response.ok) {
			throw new Error(body.error ?? `Approval failed (${response.status})`);
		}
		await Promise.all([loadDevices(), loadPending()]);
	};

	const handleGrant = async (deviceId: number, locationId: number) => {
		const response = await apiFetch(`/device-auth/devices/${deviceId}/access`, {
			method: "POST",
			body: JSON.stringify({ locationId }),
		});
		const body = await response.json().catch(() => ({}));
		if (!response.ok) throw new Error(body.error ?? "Grant failed");
		await loadDevices();
	};

	const handleRevoke = async (deviceId: number, locationId: number) => {
		const response = await apiFetch(
			`/device-auth/devices/${deviceId}/access/${locationId}`,
			{ method: "DELETE" },
		);
		const body = await response.json().catch(() => ({}));
		if (!response.ok) throw new Error(body.error ?? "Revoke failed");
		await loadDevices();
	};

	if (!user) {
		return (
			<div className="min-h-screen bg-darkerBg text-white flex items-center justify-center p-6">
				<div className="w-full max-w-lg rounded-2xl border border-faintWhite bg-primaryBg p-6 sm:p-8 shadow-lg">
					<div className="text-2xl font-semibold tracking-tight">Devices</div>
					<p className="mt-2 text-white/60">
						Sign in to manage POS, kiosk, and kitchen display devices.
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
		<div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-10">
			<div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
				<div className="flex flex-col gap-2">
					<div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
						<TabletSmartphone className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
						Devices
					</div>
					<p className="text-white/60 max-w-2xl">
						{hasValidLocation
							? `POS, kiosk, and kitchen displays with access to ${getLocationDisplayName(selectedLocation!)}.`
							: "Select a location to view and manage its devices."}
					</p>
				</div>

				<Button
					onClick={() => void Promise.all([loadDevices(), loadPending()])}
					disabled={status === "loading"}
					className="inline-flex items-center gap-2 rounded-full border border-faintWhite px-4 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:text-white/40 w-fit"
				>
					<RefreshCw className={`h-4 w-4 ${status === "loading" ? "animate-spin" : ""}`} />
					{status === "loading" ? "Refreshing…" : "Refresh"}
				</Button>
			</div>

			{/* Pending activations */}
			{pending.length > 0 ? (
				<section className="flex flex-col gap-4">
					<div className="flex items-baseline justify-between gap-4">
						<h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
							Waiting for approval
						</h2>
						<span className="text-sm text-amber-400/70 tabular-nums">
							{pending.length} pending
						</span>
					</div>
					<p className="text-sm text-white/45 -mt-2">
						These devices are requesting access. Approve them and assign a home location.
					</p>
					<div className="flex flex-col gap-3">
						{pending.map((activation) => (
							<PendingActivationRow
								key={activation.requestId}
								activation={activation}
								onApprove={(requestId, locationId) =>
									handleApprove({ requestId, locationId })
								}
							/>
						))}
					</div>
				</section>
			) : null}

			{/* Registered devices */}
			<section className="flex flex-col gap-4">
				<div className="flex items-baseline justify-between gap-4">
					<h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
						Your devices
					</h2>
					<span className="text-sm text-white/45 tabular-nums">
						{locationDevices.length}{" "}
						{locationDevices.length === 1 ? "device" : "devices"}
					</span>
				</div>

				{message ? (
					<div className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
						{message}
					</div>
				) : null}

				{!hasValidLocation ? (
					<div className="rounded-xl border border-dashed border-faintWhite bg-darkerBg/40 p-8 text-center">
						<p className="text-white/60">No location selected.</p>
						<p className="mt-2 text-sm text-white/40">
							Choose a location from the locations page to manage its devices.
						</p>
					</div>
				) : null}

				{hasValidLocation && status === "loading" && locationDevices.length === 0 ? (
					<div className="rounded-xl border border-faintWhite bg-darkerBg/60 p-6 text-white/55">
						Loading devices…
					</div>
				) : null}

				{hasValidLocation && status !== "loading" && locationDevices.length === 0 ? (
					<div className="rounded-xl border border-dashed border-faintWhite bg-darkerBg/40 p-8 text-center">
						<p className="text-white/60">No devices at this location yet.</p>
						<p className="mt-2 text-sm text-white/40">
							Pair a device using the section below, then it will appear here.
						</p>
					</div>
				) : null}

				{hasValidLocation && locationDevices.length > 0 ? (
					<div className="flex flex-col gap-3">
						{locationDevices.map((device) => (
							<DeviceRow
								key={device.deviceId}
								device={device}
								onManageAccess={(d) => setModalDevice(d)}
								onDelete={(d) =>
									confirmDeleteDevice(d, { onDeleted: () => void loadDevices() })
								}
							/>
						))}
					</div>
				) : null}
			</section>

			{/* Manual code entry fallback */}
			<DeviceActivationPanel
				onApprove={(input) => handleApprove({ activationCode: input.activationCode, locationId: input.locationId })}
			/>

			<DeviceAccessModal
				device={modalDevice}
				locations={locations}
				onClose={() => setModalDevice(null)}
				onGrant={handleGrant}
				onRevoke={handleRevoke}
			/>
		</div>
	);
}
