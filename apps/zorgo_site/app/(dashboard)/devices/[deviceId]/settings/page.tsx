"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, MonitorPlay } from "lucide-react";
import { API_BASE_URL, Platforms, supabase } from "@zorgo";
import useDeviceSettingsStore from "@zorgo/universal/store/DeviceSettingsStore";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import type { ManagedDevice } from "../../components/DeviceRow";

async function getAccessToken(): Promise<string> {
	const { data: { session } } = await supabase.auth.getSession();
	const token = session?.access_token;
	if (!token) throw new Error("You are not authenticated");
	return token;
}

export default function DeviceSettingsPage() {
	const router = useRouter();
	const params = useParams();
	const deviceId = Number(params.deviceId);

	const [device, setDevice] = useState<ManagedDevice | null>(null);
	const [deviceStatus, setDeviceStatus] = useState<"loading" | "ready" | "error">("loading");
	const [componentTypes, setComponentTypes] = useState<{ id: number; type_name: string }[]>([]);
	const [filterMode, setFilterMode] = useState<"include" | "exclude">("include");
	const [localVolume, setLocalVolume] = useState<number | null>(null);
	
	const initialize = useDeviceSettingsStore((state) => state.initialize);
	const cleanup = useDeviceSettingsStore((state) => state.cleanup);
	const loaded = useDeviceSettingsStore((state) => state.loaded);
	const settings = useDeviceSettingsStore((state) => state.settings) as any;
	const updateSettings = useDeviceSettingsStore((state) => state.updateSettings);
	
	useEffect(() => {
		if (!deviceId || Number.isNaN(deviceId)) return;

		const fetchDevice = async () => {
			try {
				const token = await getAccessToken();
				const res = await fetch(`${API_BASE_URL}/device-auth/devices`, {
					headers: { Authorization: `Bearer ${token}` }
				});
				if (!res.ok) throw new Error("Failed to fetch devices");
				const body = await res.json();
				const found = (body.devices || []).find((d: any) => d.deviceId === deviceId);
				if (!found) throw new Error("Device not found");
				setDevice(found);
				setDeviceStatus("ready");
				
				if (found.appSource === "kitchen_display") {
					void initialize(deviceId, Platforms.KitchenDisplay);
				} else {
					throw new Error("Settings not supported for this device type");
				}
			} catch (err) {
				console.error(err);
				setDeviceStatus("error");
			}
		};

		void fetchDevice();

		supabase
			.from("component_types")
			.select("id, type_name")
			.order("type_name")
			.then(({ data }) => {
				if (data) setComponentTypes(data);
			});

		return () => {
			cleanup();
		};
	}, [deviceId, initialize, cleanup]);

	if (deviceStatus === "loading") {
		return <div className="p-8 text-white/50">Loading device...</div>;
	}

	if (deviceStatus === "error" || !device) {
		return <div className="p-8 text-red-400">Failed to load device or settings are unsupported.</div>;
	}

	// KDS Settings specific UI
	if (!loaded || !settings) {
		return <div className="p-8 text-white/50">Loading settings...</div>;
	}

	const handleUpdate = async (patch: any) => {
		try {
			await updateSettings(patch);
		} catch (err) {
			console.error("Failed to update settings:", err);
		}
	};

	const filter = settings.categoryFilter || { includeCategoryIds: [], excludeCategoryIds: [] };
	const activeIds = filterMode === "include" ? (filter.includeCategoryIds || []) : (filter.excludeCategoryIds || []);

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

	return (
		<div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-8">
			{/* Header */}
			<div className="flex items-center gap-4">
				<button 
					onClick={() => router.push('/devices')}
					className="rounded-full bg-white/5 p-3 text-white/60 transition hover:bg-white/10 hover:text-white"
				>
					<ArrowLeft className="h-5 w-5" />
				</button>
				<div>
					<div className="flex items-center gap-2">
						<MonitorPlay className="h-5 w-5 text-white/50" />
						<div className="text-sm font-medium uppercase tracking-wider text-white/50">
							{device.appSource === 'kitchen_display' ? 'KDS Settings' : 'Device Settings'}
						</div>
					</div>
					<h1 className="mt-1 text-3xl font-semibold tracking-tight">
						{device.deviceName || `Device ${device.deviceId}`}
					</h1>
				</div>
			</div>

			<div className="grid gap-6 lg:grid-cols-[1fr_400px]">
				<div className="space-y-6">
					
					{/* Display Settings */}
					<section className="rounded-3xl border border-faintWhite bg-darkerBg p-6 sm:p-8 shadow-lg">
						<h2 className="text-xl font-semibold tracking-tight">Display</h2>
						<p className="mt-1 text-sm text-white/50">Configure layout and rendering options.</p>

						<div className="mt-6 space-y-6">
							<div className="flex items-center justify-between">
								<div>
									<div className="font-medium">Two-Row Layout</div>
									<div className="text-sm text-white/50">Display orders across two rows instead of a single scrolling row.</div>
								</div>
								<Switch 
									checked={settings.display?.twoRowLayout ?? false}
									onCheckedChange={(val) => handleUpdate({ display: { ...settings.display, twoRowLayout: val } })}
								/>
							</div>
						</div>
					</section>

					{/* Sounds Settings */}
					<section className="rounded-3xl border border-faintWhite bg-darkerBg p-6 sm:p-8 shadow-lg">
						<h2 className="text-xl font-semibold tracking-tight">Sounds</h2>
						<p className="mt-1 text-sm text-white/50">Manage audio alerts and volume.</p>

						<div className="mt-6 space-y-6">
							<div className="flex items-center justify-between">
								<div>
									<div className="font-medium">Order Chime</div>
									<div className="text-sm text-white/50">Play a sound when a new ticket arrives.</div>
								</div>
								<Switch 
									checked={settings.sounds?.orderChimeEnabled ?? true}
									onCheckedChange={(val) => handleUpdate({ sounds: { ...settings.sounds, orderChimeEnabled: val } })}
								/>
							</div>
							
							<hr className="border-faintWhite/50" />

							<div className="flex items-center justify-between">
								<div>
									<div className="font-medium">Modification Chime</div>
									<div className="text-sm text-white/50">Play a sound when an existing order is edited via POS.</div>
								</div>
								<Switch 
									checked={settings.sounds?.changeMadeChimeEnabled ?? true}
									onCheckedChange={(val) => handleUpdate({ sounds: { ...settings.sounds, changeMadeChimeEnabled: val } })}
								/>
							</div>

							<hr className="border-faintWhite/50" />

							<div className="space-y-4">
								<div className="flex items-center justify-between">
									<div className="font-medium">Volume</div>
									<div className="text-sm text-white/50 tabular-nums">
										{localVolume ?? settings.sounds?.volume ?? 80}%
									</div>
								</div>
								<Slider 
									min={0} max={100} step={1}
									value={[localVolume ?? settings.sounds?.volume ?? 80]}
									onValueChange={(val) => setLocalVolume(val[0])}
									onValueCommit={(val) => {
										void handleUpdate({ sounds: { ...settings.sounds, volume: val[0] } });
									}}
								/>
							</div>
						</div>
					</section>
				</div>
				
				<div className="space-y-6">
					{/* Category Filter */}
					<section className="rounded-3xl border border-faintWhite bg-darkerBg p-6 sm:p-8 shadow-lg">
						<h2 className="text-xl font-semibold tracking-tight">Component Categories</h2>
						<p className="mt-1 text-sm text-white/50">Restrict which items appear on this KDS.</p>
						<div className="mt-6 flex flex-col gap-4">
							<div className="flex gap-2 border-b border-faintWhite pb-4">
								{(["include", "exclude"] as const).map((mode) => (
									<button
										key={mode}
										type="button"
										onClick={() => setFilterMode(mode)}
										className={[
											"rounded-full px-4 py-2 text-sm font-medium capitalize transition-all",
											filterMode === mode
												? "bg-white text-primaryBg"
												: "border border-white/10 text-white/60 hover:border-white/30 hover:text-white",
										].join(" ")}
									>
										{mode}
									</button>
								))}
							</div>
							
							<div className="flex flex-wrap gap-2">
								{componentTypes.length === 0 ? (
									<p className="text-sm text-white/45">Loading component categories…</p>
								) : (
									componentTypes.map((c) => {
										const selected = activeIds.includes(c.id);
										return (
											<button
												key={c.id}
												type="button"
												onClick={() => toggleCategory(c.id)}
												className={[
													"rounded-full px-3 py-1.5 text-sm border transition-all",
													selected
														? "bg-white/15 border-white/40 text-white"
														: "border-white/10 text-white/55 hover:border-white/30 hover:text-white/80",
												].join(" ")}
											>
												{c.type_name}
											</button>
										);
									})
								)}
							</div>
						</div>
					</section>
				</div>
			</div>
		</div>
	);
}
