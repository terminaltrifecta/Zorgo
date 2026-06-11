'use client';

import { useState } from 'react';
import { useKdsBootContext } from '@/lib/KdsBootContext';
import { getKdsAuthStatusLabel } from '@/lib/kdsAuthStatus';
import { ActionRow, InfoBlock, Row, SectionCard } from '@/components/SettingsUi';

export default function DeviceAuthSection() {
  const boot = useKdsBootContext();
  const [reactivatePending, setReactivatePending] = useState(false);

  const statusLabel = getKdsAuthStatusLabel({
    status: boot.status,
    user: boot.user,
    device: boot.device,
    activation: boot.activation,
  });

  const showActivationCode = boot.activation?.status === 'pending' && boot.activation.activationCode;

  const handleReactivate = async () => {
    if (reactivatePending) return;
    setReactivatePending(true);
    try {
      await boot.startActivation(true);
    } finally {
      setReactivatePending(false);
    }
  };

  return (
    <SectionCard title="Device">
      <Row
        label="Status"
        right={
          <span
            className={`text-sm font-medium tabular-nums ${
              boot.status === 'authenticated' ? 'text-emerald-400' : 'text-white/50'
            }`}
          >
            {statusLabel}
          </span>
        }
      />

      {boot.device ? (
        <>
          <Row label="Device" right={<span className="text-sm font-medium text-white/50 tabular-nums">#{boot.device.device_id}</span>} />
          <Row
            label="Location"
            right={<span className="text-sm font-medium text-white/50 tabular-nums">{boot.device.location_id}</span>}
          />
        </>
      ) : null}

      {boot.user?.email ? (
        <Row
          label="Account"
          right={<span className="text-sm font-medium text-white/50 truncate max-w-[280px]">{boot.user.email}</span>}
        />
      ) : null}

      {showActivationCode ? (
        <InfoBlock>
          <p className="text-xs font-semibold uppercase tracking-widest text-white/40">Activation code</p>
          <p className="font-mono text-3xl tracking-[0.35em] font-bold text-white tabular-nums pt-1">
            {boot.activation!.activationCode}
          </p>
          {boot.activation?.expiresAt ? (
            <p className="text-sm text-white/45 pt-1">
              Expires {new Date(boot.activation.expiresAt).toLocaleString()}
            </p>
          ) : null}
          <p className="text-sm text-white/45">Approve in Zorgo dashboard → Devices</p>
        </InfoBlock>
      ) : null}

      {boot.user ? (
        <ActionRow label="Sign out" hint="Local session" tone="danger" onClick={() => void boot.signOut()} />
      ) : null}

      <ActionRow
        label="Force re-auth"
        hint={boot.reauthPending ? 'Reconnecting…' : 'Reconnect'}
        onClick={() => void boot.forceReauth()}
        disabled={!boot.device?.active || boot.reauthPending}
      />

      <ActionRow
        label="Re-activate device"
        hint={reactivatePending ? 'Requesting…' : 'New code'}
        onClick={() => void handleReactivate()}
        disabled={reactivatePending}
      />

      {boot.error ? <p className="px-5 py-3 text-sm text-red-400/90">{boot.error}</p> : null}
    </SectionCard>
  );
}
