"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Platforms } from "@zorgo";
import { fetchFranchiseCategories } from "@zorgo/universal/utils/inventoryUtils";
import useDeviceSettingsStore from "@zorgo/universal/store/DeviceSettingsStore";
import ToggleRow from "@/components/ToggleRow";
import { Slider } from "@/components/ui/slider";
import type { ManagedDevice } from "../../components/DeviceRow";
import { deviceTypeLabel, formatLastSeen } from "../../components/DeviceRow";
import { confirmDeleteDevice } from "../../lib/confirmDeleteDevice";
import { fetchManagedDevices } from "../../lib/devicesApi";

export default function DeviceSettingsPage() {
	const router = useRouter();
	const params = useParams();
	const deviceId = Number(params.deviceId);

	const [device, setDevice] = useState<ManagedDevice | null>(null);
	const [deviceStatus, setDeviceStatus] = useState<"loading" | "ready" | "error">("loading");
	const [deviceError, setDeviceError] = useState("");
	const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
	const [filterMode, setFilterMode] = useState<"include" | "exclude">("include");
	const [localVolume, setLocalVolume] = useState<number | null>(null);
	const [settingsError, setSettingsError] = useState<string | null>(null);

	const initialize = useDeviceSettingsStore((state) => state.initialize);
	const cleanup = useDeviceSettingsStore((state) => state.cleanup);
	const loaded = useDeviceSettingsStore((state) => state.loaded);
	const settings = useDeviceSettingsStore((state) => state.settings) as Record<string, any> | null;
	const updateSettings = useDeviceSettingsStore((state) => state.updateSettings);

	useEffect(() => {
		if (!deviceId || Number.isNaN(deviceId)) return;

		const fetchDevice = async () => {
			try {
				const devices = await fetchManagedDevices();
				const found = devices.find((d) => d.deviceId === deviceId);
				if (!found) throw new Error("Device not found");
				setDevice(found);
				setDeviceStatus("ready");

				if (found.appSource === "kitchen_display") {
					void initialize(deviceId, Platforms.KitchenDisplay);
				} else {
					throw new Error("Settings not supported for this device type");
				}

				const franchiseId = found.homeLocation?.franchise_id;
				if (franchiseId != null) {
					const data = await fetchFranchiseCategories(franchiseId);
					setCategories(data.map((c) => ({ id: c.category_id, name: c.name })));
				}
			} catch (err) {
				console.error(err);
				setDeviceStatus("error");
				setDeviceError(err instanceof Error ? err.message : "Failed to load device");
			}
		};

		void fetchDevice();

		return () => {
			cleanup();
		};
	}, [deviceId, initialize, cleanup]);

	if (deviceStatus === "loading") {
		return (
			<div className="min-h-screen bg-primaryBg text-white flex items-center justify-center p-6">
				<div className="animate-pulse text-white/60">Loading device…</div>
			</div>
		);
	}

	if (deviceStatus === "error" || !device) {
		return (
			<div className="min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6">
				<button
					type="button"
					onClick={() => router.push("/devices")}
					className="inline-flex items-center gap-2 text-sm text-white/60 transition hover:text-white"
				>
					<ArrowLeft className="h-4 w-4" />
					Devices
				</button>
				<div className="mt-6 text-sm text-red-300 max-w-lg">
					{deviceError || "Failed to load device or settings are unsupported."}
				</div>
			</div>
		);
	}

	if (!loaded || !settings) {
		return (
			<div className="min-h-screen bg-primaryBg text-white flex items-center justify-center p-6">
				<div className="animate-pulse text-white/60">Loading settings…</div>
			</div>
		);
	}

	const handleUpdate = async (patch: Record<string, unknown>) => {
		setSettingsError(null);
		try {
			await updateSettings(patch);
		} catch (err) {
			console.error("Failed to update settings:", err);
			setSettingsError(err instanceof Error ? err.message : "Failed to save settings");
		}
	};

	const filter = settings.categoryFilter || { includeCategoryIds: [], excludeCategoryIds: [] };
	const activeIds =
		filterMode === "include"
			? filter.includeCategoryIds || []
			: filter.excludeCategoryIds || [];

	const toggleCategory = (categoryId: number) => {
		const isInclude = filterMode === "include";
		const targetKey = isInclude ? "includeCategoryIds" : "excludeCategoryIds";
		const oppositeKey = isInclude ? "excludeCategoryIds" : "includeCategoryIds";

		const targetList = filter[targetKey] || [];
		const oppositeList = filter[oppositeKey] || [];

		const updatedTarget = targetList.includes(categoryId)
			? targetList.filter((id: number) => id !== categoryId)
			: [...targetList, categoryId];

		const updatedOpposite = oppositeList.filter((id: number) => id !== categoryId);

		void handleUpdate({
			categoryFilter: {
				...filter,
				[targetKey]: updatedTarget,
				[oppositeKey]: updatedOpposite,
			},
		});
	};

	const label = device.deviceName || `Device ${device.deviceId}`;
	const volume = localVolume ?? settings.sounds?.volume ?? 80;

	return (
		<div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-8">
			<button
				type="button"
				onClick={() => router.push("/devices")}
				className="inline-flex w-fit items-center gap-2 text-sm text-white/60 transition hover:text-white"
			>
				<ArrowLeft className="h-4 w-4" />
				Devices
			</button>

			{settingsError ? (
				<p className="text-sm text-red-300" role="alert">
					{settingsError}
				</p>
			) : null}

			<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
				<div className="min-w-0">
					<h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">{label}</h1>
					<p className="mt-1 text-sm text-white/45">
						{deviceTypeLabel(device.appSource)} · #{device.deviceId} · Last seen{" "}
						{formatLastSeen(device.lastSeen)}
					</p>
				</div>
				<button
					type="button"
					onClick={() =>
						confirmDeleteDevice(device, { onDeleted: () => router.push("/devices") })
					}
					className="shrink-0 self-start rounded-full border border-faintWhite/60 px-4 py-2 text-sm font-medium text-white/50 transition hover:border-red-400/40 hover:text-red-300 sm:self-auto"
				>
					Remove device
				</button>
			</div>

			<div className="rounded-2xl bg-lighterBg divide-y divide-white/5 lg:grid lg:grid-cols-2 lg:divide-y-0 lg:divide-x">
				<div className="flex flex-col divide-y divide-white/5">
					<section className="flex flex-col gap-4 p-5 sm:p-6">
						<h2 className="text-xs font-medium uppercase tracking-wider text-white/45">
							Display
						</h2>
						<ToggleRow
							label="Two-row layout"
							checked={settings.display?.twoRowLayout ?? false}
							onChange={(val) =>
								void handleUpdate({ display: { ...settings.display, twoRowLayout: val } })
							}
						/>
					</section>

					<section className="flex flex-col gap-4 p-5 sm:p-6">
						<h2 className="text-xs font-medium uppercase tracking-wider text-white/45">
							Sounds
						</h2>
						<ToggleRow
							label="Order chime"
							checked={settings.sounds?.orderChimeEnabled ?? true}
							onChange={(val) =>
								void handleUpdate({ sounds: { ...settings.sounds, orderChimeEnabled: val } })
							}
						/>
						<ToggleRow
							label="Modification chime"
							checked={settings.sounds?.changeMadeChimeEnabled ?? true}
							onChange={(val) =>
								void handleUpdate({
									sounds: { ...settings.sounds, changeMadeChimeEnabled: val },
								})
							}
						/>
						<div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:gap-4">
							<span className="shrink-0 text-sm font-medium text-white/60">Volume</span>
							<Slider
								className="flex-1"
								min={0}
								max={100}
								step={1}
								value={[volume]}
								onValueChange={(val) => setLocalVolume(val[0] ?? null)}
								onValueCommit={(val) => {
									setLocalVolume(null);
									void handleUpdate({ sounds: { ...settings.sounds, volume: val[0] } });
								}}
							/>
							<span className="shrink-0 text-sm tabular-nums text-white/45 sm:w-10 sm:text-right">
								{volume}%
							</span>
						</div>
					</section>
				</div>

				<section className="flex flex-col gap-4 p-5 sm:p-6">
					<h2 className="text-xs font-medium uppercase tracking-wider text-white/45">
						Categories
					</h2>
					<div className="flex gap-2">
						{(["include", "exclude"] as const).map((mode) => (
							<button
								key={mode}
								type="button"
								onClick={() => setFilterMode(mode)}
								className={[
									"rounded-full px-3 py-1.5 text-sm font-medium capitalize transition-colors",
									filterMode === mode
										? "bg-white text-primaryBg"
										: "text-white/50 hover:text-white/80",
								].join(" ")}
							>
								{mode}
							</button>
						))}
					</div>
					<div className="flex flex-wrap gap-2">
						{categories.length === 0 ? (
							<p className="text-sm text-white/40">No categories found.</p>
						) : (
							categories.map((c) => {
								const selected = activeIds.includes(c.id);
								return (
									<button
										key={c.id}
										type="button"
										onClick={() => toggleCategory(c.id)}
										className={[
											"rounded-full px-3 py-1 text-sm transition-colors",
											selected
												? "bg-white/15 text-white"
												: "text-white/45 hover:text-white/70",
										].join(" ")}
									>
										{c.name}
									</button>
								);
							})
						)}
					</div>
				</section>
			</div>
		</div>
	);
}
