"use client";

import deepEqual from "fast-deep-equal";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@headlessui/react";
import { ArrowLeft, Settings2 } from "lucide-react";
import { AuthStore, LocationStore, MenuStore } from "@zorgo";
import DeviceSettingsStore from "@zorgo/universal/store/DeviceSettingsStore";
import {
	kdsDeviceSettingsSchema,
	type KdsDeviceSettings,
} from "@zorgo/universal/schemas/deviceSettingsSchemas";
import { formatValidationError } from "@zorgo/universal/utils/deviceSettingsUtils";
import supabase from "@/lib/supabase";
import { openConfirmationModal } from "@/components/ModalMounter";
import KdsDeviceSettingsForm from "../../components/KdsDeviceSettingsForm";
import { deactivateDevice, fetchManagedDevices } from "../../lib/devicesApi";
import { deviceTypeLabel, isKdsDevice, type ManagedDevice } from "../../types";

export default function DeviceSettingsPage() {
	const router = useRouter();
	const params = useParams<{ deviceId: string }>();
	const deviceId = Number(params.deviceId);
	const user = AuthStore((s) => s.user);
	const signInWithGoogle = AuthStore((s) => s.signInWithGoogle);
	const franchiseId = LocationStore((s) => s.franchiseId);

	const loaded = DeviceSettingsStore((s) => s.loaded);
	const saved = DeviceSettingsStore((s) => s.settings as KdsDeviceSettings | null);
	const storeError = DeviceSettingsStore((s) => s.error);
	const updateSettings = DeviceSettingsStore((s) => s.updateSettings);

	const [device, setDevice] = useState<ManagedDevice | null>(null);
	const [pageError, setPageError] = useState<string | null>(null);
	const [draft, setDraft] = useState<KdsDeviceSettings | null>(null);
	const [saving, setSaving] = useState(false);
	const [saveMessage, setSaveMessage] = useState<string | null>(null);
	const userEditedRef = useRef(false);

	const dirty = useMemo(
		() => !!(draft && saved && !deepEqual(draft, saved)),
		[draft, saved],
	);

	useEffect(() => {
		if (!user || !Number.isFinite(deviceId)) return;

		DeviceSettingsStore.getState().setSupabaseClient(supabase);
		void DeviceSettingsStore.getState().initialize(deviceId, "kitchen_display");

		const poll = setInterval(() => {
			void DeviceSettingsStore.getState().reloadSettings();
		}, 3_000);

		return () => {
			clearInterval(poll);
			DeviceSettingsStore.getState().cleanup();
		};
	}, [user, deviceId]);

	// Pull remote changes unless the user has local unsaved edits.
	useEffect(() => {
		if (!saved) return;
		if (userEditedRef.current) return;
		setDraft(structuredClone(saved));
	}, [saved]);

	const handleDraftChange = useCallback((next: KdsDeviceSettings) => {
		userEditedRef.current = true;
		setDraft(next);
	}, []);

	useEffect(() => {
		if (franchiseId) {
			MenuStore.getState().setFranchiseId(franchiseId);
			MenuStore.getState().start();
		}
	}, [franchiseId]);

	const loadDevice = useCallback(async () => {
		if (!Number.isFinite(deviceId)) {
			setPageError("Invalid device ID.");
			return;
		}
		try {
			const devices = await fetchManagedDevices();
			const match = devices.find((d) => d.deviceId === deviceId) ?? null;
			if (!match) {
				setPageError("Device not found or you don't have access.");
				return;
			}
			if (!isKdsDevice(match)) {
				setPageError("Settings are only available for kitchen displays.");
				return;
			}
			setDevice(match);
		} catch (err) {
			setPageError(err instanceof Error ? err.message : "Failed to load device");
		}
	}, [deviceId]);

	useEffect(() => {
		if (user) void loadDevice();
	}, [user, loadDevice]);

	const handleSave = async () => {
		if (!draft || !dirty) return;

		const validated = kdsDeviceSettingsSchema.safeParse(draft);
		if (!validated.success) {
			setSaveMessage(formatValidationError(validated.error));
			return;
		}

		setSaving(true);
		setSaveMessage(null);
		try {
			const data = validated.data;
			const hasCategoryFilter =
				(data.categoryFilter?.includeCategoryIds.length ?? 0) > 0 ||
				(data.categoryFilter?.excludeCategoryIds.length ?? 0) > 0;

			await updateSettings({
				printing: data.printing,
				sounds: data.sounds,
				display: data.display,
				categoryFilter: hasCategoryFilter ? data.categoryFilter : undefined,
			});
			userEditedRef.current = false;
			setSaveMessage("Settings saved.");
		} catch (err) {
			setSaveMessage(formatValidationError(err));
		} finally {
			setSaving(false);
		}
	};

	const confirmRemoveDevice = () => {
		if (!device?.active) return;
		const label = device.deviceName || `Device ${deviceId}`;
		openConfirmationModal({
			header: "Remove this device?",
			description: `${label} will be deactivated and signed out immediately. You can pair it again later with a new activation code.`,
			confirm: {
				text: "Remove device",
				variant: "destructive",
				dismissMode: "close",
				handle: async () => {
					await deactivateDevice(deviceId);
					router.push("/devices");
				},
			},
			reject: {
				text: "Cancel",
				dismissMode: "close",
			},
		});
	};

	if (!user) {
		return (
			<div className="min-h-screen bg-darkerBg text-white flex items-center justify-center p-6">
				<div className="w-full max-w-lg rounded-2xl border border-faintWhite bg-primaryBg p-8">
					<p className="text-white/60">Sign in to configure device settings.</p>
					<Button
						onClick={() => signInWithGoogle()}
						className="mt-6 w-full rounded-full bg-white py-3 font-semibold text-primaryBg"
					>
						Log in
					</Button>
				</div>
			</div>
		);
	}

	if (pageError) {
		return (
			<div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6">
				<Link
					href="/devices"
					className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-white"
				>
					<ArrowLeft className="h-4 w-4" />
					Back to devices
				</Link>
				<div className="mt-8 rounded-2xl border border-red-400/40 bg-red-500/10 p-6 text-red-100">
					{pageError}
				</div>
			</div>
		);
	}

	const title = device?.deviceName || `Device ${deviceId}`;

	return (
		<div className="w-full min-w-0 text-white flex flex-col gap-8">
			<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
				<div className="flex flex-col gap-3">
					<Link
						href="/devices"
						className="inline-flex items-center gap-2 text-sm text-white/50 hover:text-white w-fit"
					>
						<ArrowLeft className="h-4 w-4" />
						Devices
					</Link>
					<div className="flex items-center gap-3">
						<Settings2 className="h-8 w-8 text-white/70" />
						<div>
							<h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">{title}</h1>
							<p className="text-white/50 text-sm mt-0.5">
								{deviceTypeLabel(device?.appSource ?? null)} · #{deviceId}
								{device?.homeLocation ? ` · ${device.homeLocation.name}` : ""}
							</p>
						</div>
					</div>
				</div>
			</div>

			{!loaded || !draft ? (
				<div className="text-white/50">Loading settings…</div>
			) : (
				<KdsDeviceSettingsForm
					draft={draft}
					onChange={handleDraftChange}
					error={storeError}
					showDirtyHint
					dirty={dirty}
				/>
			)}

			<section className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-darkerBg/40 p-6 sm:p-8">
				<div>
					<h2 className="text-xl font-semibold tracking-tight">Device</h2>
					<p className="mt-1 text-sm text-white/50">
						Deactivate this kitchen display and revoke its access. Pair again anytime
						with a new activation code.
					</p>
				</div>
				{device?.active ? (
					<Button
						type="button"
						onClick={confirmRemoveDevice}
						className="w-fit rounded-full border border-red-400/40 bg-red-500/10 px-5 py-2.5 text-sm font-semibold text-red-200 transition hover:border-red-400/70 hover:bg-red-500/20"
					>
						Remove device
					</Button>
				) : (
					<p className="text-sm text-white/45">This device is already inactive.</p>
				)}
			</section>

			<div className="sticky bottom-0 z-10 -mx-4 sm:-mx-6 lg:-mx-16 border-t border-white/10 bg-primaryBg/95 backdrop-blur-sm px-4 sm:px-6 lg:px-16 py-4">
				<div className="flex items-center justify-between gap-4">
					{saveMessage ? (
						<span
							className={
								saveMessage === "Settings saved."
									? "text-sm text-white/60"
									: "text-sm text-red-300"
							}
						>
							{saveMessage}
						</span>
					) : (
						<span className="text-sm text-white/40">
							{dirty ? "Unsaved changes" : "All changes saved"}
						</span>
					)}
					<Button
						onClick={() => void handleSave()}
						disabled={!dirty || saving || !draft}
						className={[
							"rounded-full px-6 py-2.5 font-semibold transition-all",
							!dirty || saving
								? "bg-white/20 text-white/50 cursor-not-allowed"
								: "bg-white text-primaryBg hover:opacity-90",
						].join(" ")}
					>
						{saving ? "Saving…" : "Save changes"}
					</Button>
				</div>
			</div>
		</div>
	);
}
