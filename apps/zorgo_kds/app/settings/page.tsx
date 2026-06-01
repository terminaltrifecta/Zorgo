'use client';

// Settings panel. Surfaces mirror ztech management-page rhythm: section label ->
// rounded card with hairline dividers. Toggle is a Headless UI Switch (same as ToggleRow).

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Switch } from '@headlessui/react';
import { X } from 'lucide-react';
import { supabase } from '@zorgo/universal/utils/supabase';
import Clock from '@/components/Clock';
import { useDeviceSettings } from '@/lib/useDeviceSettings';

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <Switch
      checked={checked}
      onChange={onChange}
      className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors border border-white/10 ${checked ? 'bg-white/20' : 'bg-lighterBg/60'}`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full transition-transform shadow-xl ${checked ? 'translate-x-6 bg-white' : 'translate-x-1 bg-white/60'}`}
      />
    </Switch>
  );
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="w-full max-w-[800px] mx-auto mt-10">
      <p className="text-xs font-semibold uppercase tracking-widest text-white/40 mb-3 px-1">{title}</p>
      <div className="bg-lighterBg border border-white/5 rounded-2xl divide-y divide-white/5">
        {children}
      </div>
    </div>
  );
}

function Row({ label, right }: { label: string; right: React.ReactNode }) {
  return (
    <div className="flex justify-between items-center px-5 py-4">
      <span className="text-base font-medium text-white/85">{label}</span>
      {right}
    </div>
  );
}

export default function Settings() {
  const router = useRouter();
  // Operational prefs persist on devices.settings (visible to ops in ztech).
  const [deviceId, setDeviceId] = useState<number | null>(null);
  const { settings, update } = useDeviceSettings(deviceId);
  // Personal prefs stay client-local — no value in roundtripping to the DB.
  const [orderChime, setOrderChime] = useState(true);
  const [changeMadeChime, setChangeMadeChime] = useState(true);
  const [twoRowLayout, setTwoRowLayout] = useState(false);
  const printers = ['Printer 1', 'Printer 2', 'Printer 3'];

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      const id = data.user?.user_metadata?.device_id;
      if (typeof id === 'number') setDeviceId(id);
    });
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

        <SectionCard title="Printing">
          <Row label="Auto Print" right={<Toggle checked={settings.autoPrint} onChange={(v) => update('autoPrint', v)} />} />
          <Row
            label="Print Size"
            right={
              <input
                type="number"
                value={settings.printSize}
                onChange={(e) => update('printSize', parseInt(e.target.value) || 12)}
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
              onClick={() => update('printerIndex', i)}
              className="w-full text-left px-5 py-4 flex justify-between items-center hover:bg-white/[0.03] transition-colors"
            >
              <span className="text-base font-medium text-white/85">{p}</span>
              <span className={`text-sm font-medium ${i === settings.printerIndex ? 'text-emerald-400' : 'text-white/40'}`}>
                {i === settings.printerIndex ? 'Connected' : 'Not Connected'}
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
