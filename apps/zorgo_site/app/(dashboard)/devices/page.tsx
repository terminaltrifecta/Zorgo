"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@headlessui/react";
import { RefreshCw, TabletSmartphone } from "lucide-react";
import { API_BASE_URL, AuthStore, LocationStore, supabase } from "@zorgo";
import DeviceActivationPanel from "./components/DeviceActivationPanel";
import DeviceRow from "./components/DeviceRow";
import DeviceAccessModal from "./components/DeviceAccessModal";
import type { ManagedDevice } from "./components/DeviceRow";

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

	const [devices, setDevices] = useState<ManagedDevice[]>([]);
	const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
	const [message, setMessage] = useState("");

	const [modalDevice, setModalDevice] = useState<ManagedDevice | null>(null);

	const loadDevices = useCallback(async () => {
		setStatus("loading");
		setMessage("");
		try {
			const token = await getAccessToken();
			const response = await fetch(`${API_BASE_URL}/device-auth/devices`, {
				headers: { Authorization: `Bearer ${token}` },
			});
			const body = await response.json().catch(() => ({}));

			if (!response.ok) {
				throw new Error(body.error ?? `Failed to load devices (${response.status})`);
			}

			const nextDevices = (body.devices ?? []) as ManagedDevice[];
			setDevices(nextDevices);
			setStatus("ready");

			// Update the active modal device reference if it's currently open
			if (modalDevice) {
				const updatedDevice = nextDevices.find(d => d.deviceId === modalDevice.deviceId);
				if (updatedDevice) {
					setModalDevice(updatedDevice);
				} else {
					setModalDevice(null);
				}
			}

		} catch (error) {
			setDevices([]);
			setStatus("error");
			setMessage(error instanceof Error ? error.message : "Failed to load devices");
		}
	}, [modalDevice]);

	useEffect(() => {
		if (user) void loadDevices();
	}, [user]);

	const handleApprove = async (input: {
		activationCode: string;
		locationId: number;
	}) => {
		const token = await getAccessToken();
		const response = await fetch(`${API_BASE_URL}/device-auth/activate/approve`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${token}`,
			},
			body: JSON.stringify({
				activationCode: input.activationCode,
				locationId: input.locationId,
			}),
		});
		const body = await response.json().catch(() => ({}));
		if (!response.ok) {
			throw new Error(body.error ?? `Approval failed (${response.status})`);
		}
		await loadDevices();
	};

	const handleGrant = async (deviceId: number, locationId: number) => {
		const token = await getAccessToken();
		const response = await fetch(
			`${API_BASE_URL}/device-auth/devices/${deviceId}/access`,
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
		if (!response.ok) throw new Error(body.error ?? "Grant failed");
		await loadDevices();
	};

	const handleRevoke = async (deviceId: number, locationId: number) => {
		const token = await getAccessToken();
		const response = await fetch(
			`${API_BASE_URL}/device-auth/devices/${deviceId}/access/${locationId}`,
			{
				method: "DELETE",
				headers: { Authorization: `Bearer ${token}` },
			},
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
						Your registered POS, kiosk, and kitchen displays. Configure KDS settings
						remotely or manage location access per device.
					</p>
				</div>

				<Button
					onClick={() => void loadDevices()}
					disabled={status === "loading"}
					className="inline-flex items-center gap-2 rounded-full border border-faintWhite px-4 py-2 text-sm font-medium text-white/80 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:text-white/40 w-fit"
				>
					<RefreshCw className={`h-4 w-4 ${status === "loading" ? "animate-spin" : ""}`} />
					{status === "loading" ? "Refreshing…" : "Refresh"}
				</Button>
			</div>

			<section className="flex flex-col gap-4">
				<div className="flex items-baseline justify-between gap-4">
					<h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
						Your devices
					</h2>
					<span className="text-sm text-white/45 tabular-nums">
						{devices.length} {devices.length === 1 ? "device" : "devices"}
					</span>
				</div>

				{message ? (
					<div className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
						{message}
					</div>
				) : null}

				{status === "loading" && devices.length === 0 ? (
					<div className="rounded-xl border border-faintWhite bg-darkerBg/60 p-6 text-white/55">
						Loading devices…
					</div>
				) : null}

				{status !== "loading" && devices.length === 0 ? (
					<div className="rounded-xl border border-dashed border-faintWhite bg-darkerBg/40 p-8 text-center">
						<p className="text-white/60">No devices yet.</p>
						<p className="mt-2 text-sm text-white/40">
							Pair a device using the section below, then it will appear here.
						</p>
					</div>
				) : null}

				{devices.length > 0 ? (
					<div className="flex flex-col gap-3">
						{devices.map((device) => (
							<DeviceRow
								key={device.deviceId}
								device={device}
								onManageAccess={(d) => setModalDevice(d)}
							/>
						))}
					</div>
				) : null}
			</section>

			<DeviceActivationPanel onApprove={handleApprove} />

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
