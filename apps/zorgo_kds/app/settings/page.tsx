'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import DeviceSettingsStore from '@zorgo/universal/store/DeviceSettingsStore';
import type { KdsDeviceSettings } from '@zorgo/universal/schemas/deviceSettingsSchemas';
import { defaultKdsCategoryFilter, useKdsDeviceSettings } from '@/hooks/useKdsDeviceSettings';
import { useKdsScale, KDS_SCALE_ORDER } from '@/hooks/useKdsScale';
import useInventoryStore from '@zorgo/universal/store/InventoryStore';
import Clock from '@/components/Clock';
import DeviceAuthSection from '@/components/DeviceAuthSection';
import { Row, SectionCard, Toggle } from '@/components/SettingsUi';
import { previewOrderChime } from '@/lib/playOrderChime';
import { haptics, hapticsSupported, setHapticsEnabled } from '@zorgo/universal/utils/haptics';

const SCALE_LABELS: Record<(typeof KDS_SCALE_ORDER)[number], string> = {
	small: 'Small',
	medium: 'Medium',
	large: 'Large',
	xl: 'XL',
};

export default function Settings() {
	const router = useRouter();
	const saved = useKdsDeviceSettings();
	const loaded = DeviceSettingsStore((s) => s.loaded);
	const storeError = DeviceSettingsStore((s) => s.error);
	const updateSettings = DeviceSettingsStore((s) => s.updateSettings);

	const categories = useInventoryStore((s) => s.categories);
	const loadCategories = useInventoryStore((s) => s.loadCategories);
	useEffect(() => {
		if (categories.length === 0) void loadCategories();
	}, [categories.length, loadCategories]);

	const [draft, setDraft] = useState(saved);
	const [filterMode, setFilterMode] = useState<'include' | 'exclude'>('include');
	const [saving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState<string | null>(null);

	const dirty = useMemo(
		() => JSON.stringify(draft) !== JSON.stringify(saved),
		[draft, saved],
	);

	const prevSavedRef = useRef(saved);
	useEffect(() => {
		const prevSaved = prevSavedRef.current;
		prevSavedRef.current = saved;

		if (JSON.stringify(draft) === JSON.stringify(prevSaved)) {
			setDraft(saved);
		}
	}, [saved, draft]);

	// Keep live haptic feedback on this screen in step with the toggle being edited.
	useEffect(() => setHapticsEnabled(draft.haptics.enabled), [draft.haptics.enabled]);

	// Live-preview the UI scale while dragging; KdsBoard reapplies the saved value on return.
	useKdsScale(draft.display.scale);

	const filter = draft.categoryFilter ?? defaultKdsCategoryFilter();
	const activeIds =
		filterMode === 'include' ? filter.includeCategoryIds : filter.excludeCategoryIds;

	const patch = (next: Partial<KdsDeviceSettings>) => {
		setDraft((prev) => ({ ...prev, ...next }));
		setSaveError(null);
	};

	const toggleCategory = (categoryId: number) => {
		const isInclude = filterMode === 'include';
		const targetKey = isInclude ? 'includeCategoryIds' : 'excludeCategoryIds';
		const oppositeKey = isInclude ? 'excludeCategoryIds' : 'includeCategoryIds';

		const targetList = filter[targetKey] || [];
		const oppositeList = filter[oppositeKey] || [];

		const updatedTarget = targetList.includes(categoryId)
			? targetList.filter((id: number) => id !== categoryId)
			: [...targetList, categoryId];

		const updatedOpposite = oppositeList.filter((id: number) => id !== categoryId);

		patch({
			categoryFilter: {
				...filter,
				[targetKey]: updatedTarget,
				[oppositeKey]: updatedOpposite,
			},
		});
	};

	const save = async () => {
		setSaving(true);
		setSaveError(null);
		try {
			await updateSettings(draft);
		} catch (err) {
			setSaveError(err instanceof Error ? err.message : 'Could not save settings');
		} finally {
			setSaving(false);
		}
	};

	const error = saveError ?? storeError;

	return (
		<div className="h-screen flex flex-col bg-primaryBg text-white">
			<div className="flex-1 overflow-y-auto pb-28">
				<div className="flex justify-between items-center p-6 pb-4">
					<Clock />
					<button
						type="button"
						onClick={() => router.back()}
						className="w-12 h-12 rounded-xl bg-lighterBg border border-white/10 hover:border-white/30 flex items-center justify-center transition-colors"
						aria-label="Close settings"
					>
						<X className="w-5 h-5 text-white/80" />
					</button>
				</div>

				<DeviceAuthSection />

				{!loaded ? (
					<p className="text-center text-sm text-white/45 mt-8">Loading settings…</p>
				) : null}

				{error && loaded ? (
					<p className="max-w-[800px] mx-auto mt-4 px-4 text-sm text-red-300">{error}</p>
				) : null}

				<SectionCard title="Sounds">
					<Row
						label="Order chime"
						right={
							<Toggle
								checked={draft.sounds.orderChimeEnabled}
								onChange={(v) => {
									haptics.selection();
									patch({ sounds: { ...draft.sounds, orderChimeEnabled: v } });
								}}
							/>
						}
					/>
					<Row
						label="Change chime"
						right={
							<Toggle
								checked={draft.sounds.changeMadeChimeEnabled}
								onChange={(v) => {
									haptics.selection();
									patch({ sounds: { ...draft.sounds, changeMadeChimeEnabled: v } });
								}}
							/>
						}
					/>
					<Row
						label={`Volume (${draft.sounds.volume}%)`}
						right={
							<input
								type="range"
								min={0}
								max={100}
								value={draft.sounds.volume}
								onChange={(e) => {
									const volume = Number(e.target.value);
									patch({ sounds: { ...draft.sounds, volume } });
								}}
								onPointerUp={(e) =>
									previewOrderChime(Number((e.target as HTMLInputElement).value))
								}
								className="w-36 accent-white"
							/>
						}
					/>
				</SectionCard>

				<SectionCard title="Haptics">
					<Row
						label={hapticsSupported() ? 'Vibration feedback' : 'Vibration feedback (unsupported on this device)'}
						right={
							<Toggle
								checked={draft.haptics.enabled}
								onChange={(v) => {
									setHapticsEnabled(v); // apply immediately so the preview tick fires
									if (v) haptics.selection();
									patch({ haptics: { enabled: v } });
								}}
							/>
						}
					/>
				</SectionCard>

				<SectionCard title="Display">
					<Row
						label="Two-row layout"
						right={
							<Toggle
								checked={draft.display.twoRowLayout}
								onChange={(v) => {
									haptics.selection();
									patch({ display: { ...draft.display, twoRowLayout: v } });
								}}
							/>
						}
					/>
					<Row
						label={`Scale (${SCALE_LABELS[draft.display.scale]})`}
						right={
							<input
								type="range"
								min={0}
								max={KDS_SCALE_ORDER.length - 1}
								step={1}
								value={KDS_SCALE_ORDER.indexOf(draft.display.scale)}
								onChange={(e) => {
									haptics.selection();
									patch({
										display: {
											...draft.display,
											scale: KDS_SCALE_ORDER[Number(e.target.value)],
										},
									});
								}}
								className="w-36 accent-white"
							/>
						}
					/>
				</SectionCard>

				<SectionCard title="Item Categories">
					<div className="px-5 py-4 flex gap-2 border-b border-white/5">
						{(['include', 'exclude'] as const).map((mode) => (
							<button
								key={mode}
								type="button"
								onClick={() => setFilterMode(mode)}
								className={[
									'rounded-full px-4 py-2 text-sm font-medium capitalize transition',
									filterMode === mode
										? 'bg-white text-primaryBg'
										: 'border border-white/10 text-white/60 hover:text-white',
								].join(' ')}
							>
								{mode}
							</button>
						))}
					</div>
					<div className="px-5 py-4 flex flex-wrap gap-2">
						{categories.length === 0 ? (
							<p className="text-sm text-white/45">No item categories found.</p>
						) : (
							categories.map((c) => {
								const selected = activeIds.includes(c.category_id);
								return (
									<button
										key={c.category_id}
										type="button"
										onClick={() => toggleCategory(c.category_id)}
										className={[
											'rounded-full px-3 py-1.5 text-sm border transition',
											selected
												? 'bg-white/15 border-white/40 text-white'
												: 'border-white/10 text-white/55 hover:border-white/30',
										].join(' ')}
									>
										{c.name}
									</button>
								);
							})
						)}
					</div>
				</SectionCard>
			</div>

			{dirty ? (
				<div className="fixed bottom-0 inset-x-0 z-40 border-t border-white/10 bg-primaryBg/95 backdrop-blur px-6 py-4">
					<div className="max-w-[800px] mx-auto flex gap-3 justify-end">
						<button
							type="button"
							onClick={() => setDraft(saved)}
							disabled={saving}
							className="px-5 py-3 rounded-xl border border-white/10 text-white/80 font-medium hover:border-white/30 disabled:opacity-50"
						>
							Discard
						</button>
						<button
							type="button"
							onClick={() => void save()}
							disabled={saving}
							className="px-6 py-3 rounded-xl bg-white text-primaryBg font-semibold hover:bg-white/90 disabled:opacity-50"
						>
							{saving ? 'Saving…' : 'Save'}
						</button>
					</div>
				</div>
			) : null}
		</div>
	);
}
