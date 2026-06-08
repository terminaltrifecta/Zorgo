'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import DeviceSettingsStore from '@zorgo/universal/store/DeviceSettingsStore';
import type { KdsDeviceSettings } from '@zorgo/universal/schemas/deviceSettingsSchemas';
import { useKdsDeviceSettings } from '@/lib/useKdsDeviceSettings';
import Clock from '@/components/Clock';
import DeviceAuthSection from '@/components/DeviceAuthSection';
import { supabase } from '@zorgo/universal/utils/supabase';
import { Row, SectionCard, Toggle } from '@/components/SettingsUi';
import { previewOrderChime } from '@/lib/playOrderChime';

const emptyFilter = () => ({
	includeCategoryIds: [] as number[],
	excludeCategoryIds: [] as number[],
});

export default function Settings() {
	const router = useRouter();
	const saved = useKdsDeviceSettings();
	const loaded = DeviceSettingsStore((s) => s.loaded);
	const storeError = DeviceSettingsStore((s) => s.error);
	const updateSettings = DeviceSettingsStore((s) => s.updateSettings);

	const [componentTypes, setComponentTypes] = useState<{ id: number; type_name: string }[]>([]);
	useEffect(() => {
		supabase
			.from('component_types')
			.select('id, type_name')
			.order('type_name')
			.then(({ data }) => {
				if (data) setComponentTypes(data);
			});
	}, []);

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

	const filter = draft.categoryFilter ?? emptyFilter();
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
			? targetList.filter((id) => id !== categoryId)
			: [...targetList, categoryId];

		const updatedOpposite = oppositeList.filter((id) => id !== categoryId);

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
								onChange={(v) => patch({ sounds: { ...draft.sounds, orderChimeEnabled: v } })}
							/>
						}
					/>
					<Row
						label="Change chime"
						right={
							<Toggle
								checked={draft.sounds.changeMadeChimeEnabled}
								onChange={(v) =>
									patch({ sounds: { ...draft.sounds, changeMadeChimeEnabled: v } })
								}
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

				<SectionCard title="Display">
					<Row
						label="Two-row layout"
						right={
							<Toggle
								checked={draft.display.twoRowLayout}
								onChange={(v) => patch({ display: { twoRowLayout: v } })}
							/>
						}
					/>
				</SectionCard>

				<SectionCard title="Component Categories">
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
						{componentTypes.length === 0 ? (
							<p className="text-sm text-white/45">
								Loading component categories…
							</p>
						) : (
							componentTypes.map((c) => {
								const selected = activeIds.includes(c.id);
								return (
									<button
										key={c.id}
										type="button"
										onClick={() => toggleCategory(c.id)}
										className={[
											'rounded-full px-3 py-1.5 text-sm border transition',
											selected
												? 'bg-white/15 border-white/40 text-white'
												: 'border-white/10 text-white/55 hover:border-white/30',
										].join(' ')}
									>
										{c.type_name}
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
