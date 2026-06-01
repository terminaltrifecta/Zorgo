'use client';

// Settings panel. Surfaces mirror ztech management-page rhythm: section label ->
// rounded card with hairline dividers. Toggle is a Headless UI Switch (same as ToggleRow).
// Edits are staged locally; Save persists via DeviceSettingsStore (syncs to remote dashboard).

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import DeviceSettingsStore from '@zorgo/universal/store/DeviceSettingsStore';
import MenuStore from '@zorgo/universal/store/MenuStore';
import type { KdsDeviceSettings } from '@zorgo/universal/schemas/deviceSettingsSchemas';
import { useKdsDeviceSettings } from '@/lib/useKdsDeviceSettings';
import { useKdsBootContext } from '@/lib/KdsBootContext';
import Clock from '@/components/Clock';
import DeviceAuthSection from '@/components/DeviceAuthSection';
import { Row, SectionCard, Toggle } from '@/components/SettingsUi';

const emptyCategoryFilter = () => ({
  includeCategoryIds: [] as number[],
  excludeCategoryIds: [] as number[],
});

function settingsEqual(a: KdsDeviceSettings, b: KdsDeviceSettings) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function menuRefreshEpoch(value: unknown): number {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'string' || typeof value === 'number') {
    const t = new Date(value).getTime();
    return Number.isNaN(t) ? 0 : t;
  }
  return 0;
}

export default function Settings() {
  const router = useRouter();
  const boot = useKdsBootContext();
  const saved = useKdsDeviceSettings();
  const loaded = DeviceSettingsStore((s) => s.loaded);
  const storeError = DeviceSettingsStore((s) => s.error);
  const updateSettings = DeviceSettingsStore((s) => s.updateSettings);
  const menuFranchiseId = MenuStore((s) => s.franchiseId);
  const lastMenuUpdate = MenuStore((s) => s.lastUpdatedAt);
  const categories = MenuStore((s) => s.categories).filter((c) => c.category_id > 0);
  const categoriesLoading =
    boot.status === 'authenticated' &&
    !!menuFranchiseId &&
    categories.length === 0 &&
    menuRefreshEpoch(lastMenuUpdate) === 0;

  const [draft, setDraft] = useState<KdsDeviceSettings>(saved);
  const [activeFilterMode, setActiveFilterMode] = useState<'include' | 'exclude'>('include');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const userEditedRef = useRef(false);

  useEffect(() => {
    if (userEditedRef.current) return;
    setDraft(structuredClone(saved));
  }, [saved]);

  const dirty = useMemo(() => !settingsEqual(draft, saved), [draft, saved]);
  const printers = ['Printer 1', 'Printer 2', 'Printer 3'];
  const { printing, sounds, display } = draft;
  const filter = draft.categoryFilter ?? emptyCategoryFilter();
  const selectedSet = new Set(
    activeFilterMode === 'include' ? filter.includeCategoryIds : filter.excludeCategoryIds,
  );

  const patchDraft = (patch: Partial<KdsDeviceSettings>) => {
    userEditedRef.current = true;
    setDraft((prev) => ({ ...prev, ...patch }));
    setSaveError(null);
  };

  const toggleCategory = (categoryId: number) => {
    const key = activeFilterMode === 'include' ? 'includeCategoryIds' : 'excludeCategoryIds';
    const current = filter[key];
    const next = current.includes(categoryId)
      ? current.filter((id) => id !== categoryId)
      : [...current, categoryId];
    patchDraft({ categoryFilter: { ...filter, [key]: next } });
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      await updateSettings(draft);
      userEditedRef.current = false;
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setDraft(structuredClone(saved));
    userEditedRef.current = false;
    setSaveError(null);
  };

  const categoryName = (id: number) =>
    categories.find((c) => c.category_id === id)?.name ?? `Category ${id}`;

  useEffect(() => {
    localStorage.setItem('changeMadeChime', String(changeMadeChime));
  }, [changeMadeChime]);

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

        {dirty ? (
          <div className="w-full max-w-[800px] mx-auto mt-6 px-4">
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
              Unsaved changes — tap Save to apply on this display and sync remotely.
            </div>
          </div>
        ) : null}

        {(storeError || saveError) && loaded ? (
          <div className="w-full max-w-[800px] mx-auto mt-4 px-4">
            <div className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
              {saveError ?? storeError}
            </div>
          </div>
        ) : null}

        <SectionCard title="Printing">
          <Row
            label="Auto Print"
            right={
              <Toggle
                checked={printing.autoPrint}
                onChange={(v) => patchDraft({ printing: { ...printing, autoPrint: v } })}
              />
            }
          />
          <Row
            label="Print Size"
            right={
              <input
                type="number"
                value={printing.printSize}
                onChange={(e) =>
                  patchDraft({
                    printing: { ...printing, printSize: parseInt(e.target.value, 10) || 12 },
                  })
                }
                className="w-20 h-10 text-center text-base font-semibold bg-darkerBg border border-white/10 rounded-lg text-white tabular-nums"
              />
            }
          />
        </SectionCard>

        <SectionCard title="Printer">
          {printers.map((p, i) => (
            <button
              key={p}
              type="button"
              onClick={() => patchDraft({ printing: { ...printing, printerIndex: i } })}
              className="w-full text-left px-5 py-4 flex justify-between items-center hover:bg-white/[0.03] transition-colors"
            >
              <span className="text-base font-medium text-white/85">{p}</span>
              <span
                className={`text-sm font-medium ${i === printing.printerIndex ? 'text-emerald-400' : 'text-white/40'}`}
              >
                {i === printing.printerIndex ? 'Connected' : 'Not Connected'}
              </span>
            </button>
          ))}
        </SectionCard>

        <SectionCard title="Category filter">
          <div className="px-5 py-4 flex flex-wrap gap-2 border-b border-white/5">
            {(['include', 'exclude'] as const).map((mode) => {
              const count =
                mode === 'include' ? filter.includeCategoryIds.length : filter.excludeCategoryIds.length;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setActiveFilterMode(mode)}
                  className={[
                    'rounded-full px-4 py-2 text-sm font-medium capitalize transition',
                    activeFilterMode === mode
                      ? 'bg-white text-primaryBg'
                      : 'border border-white/10 text-white/60 hover:text-white',
                  ].join(' ')}
                >
                  {mode}
                  {count > 0 ? ` (${count})` : ''}
                </button>
              );
            })}
          </div>
          <div className="px-5 py-4 flex flex-wrap gap-2">
            {categoriesLoading ? (
              <p className="text-sm text-white/45">Loading categories…</p>
            ) : categories.length === 0 ? (
              <p className="text-sm text-white/45">No categories loaded.</p>
            ) : (
              categories.map((category) => {
                const selected = selectedSet.has(category.category_id);
                const inOtherList =
                  activeFilterMode === 'include'
                    ? filter.excludeCategoryIds.includes(category.category_id)
                    : filter.includeCategoryIds.includes(category.category_id);
                return (
                  <button
                    key={category.category_id}
                    type="button"
                    onClick={() => toggleCategory(category.category_id)}
                    className={[
                      'rounded-full px-3 py-1.5 text-sm transition border',
                      selected
                        ? 'bg-white/15 border-white/40 text-white'
                        : inOtherList
                          ? 'border-white/10 text-white/35'
                          : 'border-white/10 text-white/55 hover:border-white/30 hover:text-white/80',
                    ].join(' ')}
                  >
                    {category.name}
                    {inOtherList && !selected ? ' · other list' : ''}
                  </button>
                );
              })
            )}
          </div>
          {filter.includeCategoryIds.length === 0 && filter.excludeCategoryIds.length === 0 ? (
            <p className="px-5 pb-4 text-sm text-white/40">No filter — all categories show.</p>
          ) : (
            <div className="px-5 pb-4 flex flex-col gap-1 text-sm text-white/40">
              {filter.includeCategoryIds.length > 0 ? (
                <p>Include: {filter.includeCategoryIds.map(categoryName).join(', ')}</p>
              ) : null}
              {filter.excludeCategoryIds.length > 0 ? (
                <p>Exclude: {filter.excludeCategoryIds.map(categoryName).join(', ')}</p>
              ) : null}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Sounds">
          <Row
            label="Order Chime"
            right={
              <Toggle
                checked={sounds.orderChimeEnabled}
                onChange={(v) => patchDraft({ sounds: { ...sounds, orderChimeEnabled: v } })}
              />
            }
          />
          <Row
            label="Change Made Chime"
            right={
              <Toggle
                checked={sounds.changeMadeChimeEnabled}
                onChange={(v) => patchDraft({ sounds: { ...sounds, changeMadeChimeEnabled: v } })}
              />
            }
          />
          <Row
            label={`Volume (${sounds.volume}%)`}
            right={
              <input
                type="range"
                min={0}
                max={100}
                value={sounds.volume}
                onChange={(e) =>
                  patchDraft({ sounds: { ...sounds, volume: parseInt(e.target.value, 10) } })
                }
                className="w-36 accent-white"
              />
            }
          />
        </SectionCard>

        <SectionCard title="Display">
          <Row
            label={display.twoRowLayout ? 'Two Row' : 'One Row'}
            right={
              <Toggle
                checked={display.twoRowLayout}
                onChange={(v) => patchDraft({ display: { twoRowLayout: v } })}
              />
            }
          />
        </SectionCard>
      </div>

      {dirty ? (
        <div className="fixed bottom-0 inset-x-0 z-40 border-t border-white/10 bg-primaryBg/95 backdrop-blur px-6 py-4">
          <div className="max-w-[800px] mx-auto flex gap-3 justify-end">
            <button
              type="button"
              onClick={handleDiscard}
              disabled={saving}
              className="px-5 py-3 rounded-xl border border-white/10 text-white/80 font-medium hover:border-white/30 transition-colors disabled:opacity-50"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="px-6 py-3 rounded-xl bg-white text-primaryBg font-semibold hover:bg-white/90 transition-colors disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
