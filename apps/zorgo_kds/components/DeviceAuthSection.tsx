'use client';

import { useState } from 'react';
import useKdsDeviceStore from '@/store/kdsDeviceStore';
import { getKdsAuthStatusLabel } from '@/lib/kdsAuthStatus';
import { ActionRow, InfoBlock, Row, SectionCard } from '@/components/SettingsUi';

export default function DeviceAuthSection() {
  const status = useKdsDeviceStore((s) => s.status);
  const user = useKdsDeviceStore((s) => s.user);
  const device = useKdsDeviceStore((s) => s.device);
  const activation = useKdsDeviceStore((s) => s.activation);
  const error = useKdsDeviceStore((s) => s.error);
  const reauthPending = useKdsDeviceStore((s) => s.reauthPending);
  const startActivation = useKdsDeviceStore((s) => s.startActivation);
  const signOut = useKdsDeviceStore((s) => s.signOut);
  const forceReauth = useKdsDeviceStore((s) => s.forceReauth);
  const [reactivatePending, setReactivatePending] = useState(false);

  const statusLabel = getKdsAuthStatusLabel({ status, user, device, activation });

  const showActivationCode = activation?.status === 'pending' && activation.activationCode;

  const handleReactivate = async () => {
    if (reactivatePending) return;
    setReactivatePending(true);
    try {
      await startActivation(true);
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
              status === 'authenticated' ? 'text-emerald-400' : 'text-white/50'
            }`}
          >
            {statusLabel}
          </span>
        }
      />

      {device ? (
        <>
          <Row label="Device" right={<span className="text-sm font-medium text-white/50 tabular-nums">#{device.device_id}</span>} />
          <Row
            label="Location"
            right={<span className="text-sm font-medium text-white/50 tabular-nums">{device.location_id}</span>}
          />
        </>
      ) : null}

      {user?.email ? (
        <Row
          label="Account"
          right={<span className="text-sm font-medium text-white/50 truncate max-w-[280px]">{user.email}</span>}
        />
      ) : null}

      {showActivationCode ? (
        <InfoBlock>
          <p className="text-xs font-semibold uppercase tracking-widest text-white/40">Activation code</p>
          <p className="font-mono text-3xl tracking-[0.35em] font-bold text-white tabular-nums pt-1">
            {activation!.activationCode}
          </p>
          {activation?.expiresAt ? (
            <p className="text-sm text-white/45 pt-1">
              Expires {new Date(activation.expiresAt).toLocaleString()}
            </p>
          ) : null}
          <p className="text-sm text-white/45">Approve in Zorgo dashboard → Devices</p>
        </InfoBlock>
      ) : null}

      {user ? (
        <ActionRow label="Sign out" hint="Local session" tone="danger" onClick={() => void signOut()} />
      ) : null}

      <ActionRow
        label="Force re-auth"
        hint={reauthPending ? 'Reconnecting…' : 'Reconnect'}
        onClick={() => void forceReauth()}
        disabled={!device?.active || reauthPending}
      />

      <ActionRow
        label="Re-activate device"
        hint={reactivatePending ? 'Requesting…' : 'New code'}
        onClick={() => void handleReactivate()}
        disabled={reactivatePending}
      />

      {error ? <p className="px-5 py-3 text-sm text-red-400/90">{error}</p> : null}
    </SectionCard>
  );
}
