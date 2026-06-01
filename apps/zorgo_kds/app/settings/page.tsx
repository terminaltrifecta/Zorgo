'use client';

// Settings panel. Surfaces mirror ztech management-page rhythm: section label ->
// rounded card with hairline dividers. Toggle is a Headless UI Switch (same as ToggleRow).

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import DeviceSettingsStore from '@zorgo/universal/store/DeviceSettingsStore';
import { useKdsDeviceSettings } from '@/lib/useKdsDeviceSettings';
import Clock from '@/components/Clock';
import DeviceAuthSection from '@/components/DeviceAuthSection';
import { Row, SectionCard, Toggle } from '@/components/SettingsUi';

export default function Settings() {
  const router = useRouter();
  const settings = useKdsDeviceSettings();
  const updateSettings = DeviceSettingsStore((s) => s.updateSettings);
  const { printing } = settings;
  const [orderChime, setOrderChime] = useState(true);
  const [changeMadeChime, setChangeMadeChime] = useState(true);
  const [twoRowLayout, setTwoRowLayout] = useState(false);
  const printers = ['Printer 1', 'Printer 2', 'Printer 3'];

  useEffect(() => {
    const savedLayout = localStorage.getItem('twoRowLayout');
    if (savedLayout !== null) setTwoRowLayout(savedLayout === 'true');
    const savedChime = localStorage.getItem('orderChime');
    if (savedChime !== null) setOrderChime(savedChime !== 'false');
    const savedChangeChime = localStorage.getItem('changeMadeChime');
    if (savedChangeChime !== null) setChangeMadeChime(savedChangeChime !== 'false');
  }, []);

  useEffect(() => {
    localStorage.setItem('twoRowLayout', String(twoRowLayout));
  }, [twoRowLayout]);

  useEffect(() => {
    localStorage.setItem('orderChime', String(orderChime));
  }, [orderChime]);

  useEffect(() => {
    localStorage.setItem('changeMadeChime', String(changeMadeChime));
  }, [changeMadeChime]);

  return (
    <div className="h-screen flex bg-primaryBg text-white">
      <div className="flex-1 overflow-y-auto pb-16">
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

        <SectionCard title="Printing">
          <Row
            label="Auto Print"
            right={
              <Toggle
                checked={printing.autoPrint}
                onChange={(v) => void updateSettings({ printing: { ...printing, autoPrint: v } })}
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
                  void updateSettings({ printing: { ...printing, printSize: parseInt(e.target.value) || 12 } })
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
              onClick={() => void updateSettings({ printing: { ...printing, printerIndex: i } })}
              className="w-full text-left px-5 py-4 flex justify-between items-center hover:bg-white/[0.03] transition-colors"
            >
              <span className="text-base font-medium text-white/85">{p}</span>
              <span className={`text-sm font-medium ${i === printing.printerIndex ? 'text-emerald-400' : 'text-white/40'}`}>
                {i === printing.printerIndex ? 'Connected' : 'Not Connected'}
              </span>
            </button>
          ))}
        </SectionCard>

        <SectionCard title="Sounds">
          <Row label="Order Chime" right={<Toggle checked={orderChime} onChange={setOrderChime} />} />
          <Row label="Change Made Chime" right={<Toggle checked={changeMadeChime} onChange={setChangeMadeChime} />} />
        </SectionCard>

        <SectionCard title="Display">
          <Row
            label={twoRowLayout ? 'Two Row' : 'One Row'}
            right={<Toggle checked={twoRowLayout} onChange={setTwoRowLayout} />}
          />
        </SectionCard>
      </div>
    </div>
  );
}
