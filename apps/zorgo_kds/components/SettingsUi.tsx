'use client';

import { Switch } from '@headlessui/react';

export function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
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

export function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="w-full max-w-[800px] mx-auto mt-10">
      <p className="text-xs font-semibold uppercase tracking-widest text-white/40 mb-3 px-1">{title}</p>
      <div className="bg-lighterBg border border-white/5 rounded-2xl divide-y divide-white/5">{children}</div>
    </div>
  );
}

export function Row({ label, right }: { label: string; right: React.ReactNode }) {
  return (
    <div className="flex justify-between items-center px-5 py-4 gap-4">
      <span className="text-base font-medium text-white/85">{label}</span>
      {right}
    </div>
  );
}

export function InfoBlock({ children }: { children: React.ReactNode }) {
  return <div className="px-5 py-4 space-y-1">{children}</div>;
}

export function ActionRow({
  label,
  hint,
  onClick,
  disabled,
  tone = 'default',
}: {
  label: string;
  hint?: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: 'default' | 'danger';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`w-full text-left px-5 py-4 flex justify-between items-center transition-colors disabled:opacity-40 disabled:pointer-events-none ${
        tone === 'danger' ? 'hover:bg-red-500/10' : 'hover:bg-white/[0.03]'
      }`}
    >
      <span className={`text-base font-medium ${tone === 'danger' ? 'text-red-300' : 'text-white/85'}`}>{label}</span>
      {hint ? <span className="text-sm font-medium text-white/40">{hint}</span> : null}
    </button>
  );
}
