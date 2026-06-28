'use client';

import { useState } from 'react';
import useDeviceStore from '@zorgo/universal/store/DeviceStore';
import { getKdsAuthStatusLabel } from '@/lib/kdsAuthStatus';
import { ActionRow, InfoBlock, Row, SectionCard } from '@/components/SettingsUi';
import { useLocationStore } from '@zorgo/universal';

export default function DeviceAuthSection() {
  const status = useDeviceStore((s) => s.status);
  const device = useDeviceStore((s) => s.device);
  const activation = useDeviceStore((s) => s.activation);
  const error = useDeviceStore((s) => s.error);
  const activate = useDeviceStore((s) => s.activate);
  const [reactivatePending, setReactivatePending] = useState(false);

  const location = useLocationStore((s) => s.selectedLocation);

  const statusLabel = getKdsAuthStatusLabel({ status, device, activation });
  const showActivationCode = activation?.status === 'pending' && activation.activationCode;

  const handleReactivate = async () => {
    if (reactivatePending) return;
    setReactivatePending(true);
    try {
      await activate(true);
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
          {location ? <Row
            label="Location"
            right={<span className="text-sm font-medium text-white/50 tabular-nums">{location.name}</span>}
          /> : null}
        </>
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
