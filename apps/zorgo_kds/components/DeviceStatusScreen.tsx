'use client';

import { useEffect, useRef, useState } from 'react';
import { Smartphone, QrCode, TriangleAlert, WifiOff } from 'lucide-react';
import useDeviceStore from '@zorgo/universal/store/DeviceStore';

export default function DeviceStatusScreen() {
  const status = useDeviceStore((s) => s.status);
  const activation = useDeviceStore((s) => s.activation);
  const error = useDeviceStore((s) => s.error);
  const activate = useDeviceStore((s) => s.activate);

  const [loading, setLoading] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    if (activation || startedRef.current || status !== 'activation_required') return;
    startedRef.current = true;
    void activate(false);
  }, [activation, activate, status]);

  const isExpiredOrRejected =
    activation?.status === 'rejected' ||
    (!!activation?.expiresAt && new Date(activation.expiresAt) < new Date());

  const hasPendingCode = activation?.status === 'pending' && !isExpiredOrRejected;

  const handleActivate = async (forceNew: boolean) => {
    if (loading) return;
    setLoading(true);
    try {
      await activate(forceNew);
    } finally {
      setLoading(false);
    }
  };

  let Icon = Smartphone;
  let heading = 'Pair this device';
  let body = 'Generate an activation code and approve it in the Zorgo dashboard under Devices.';

  if (status === 'connection_error') {
    Icon = WifiOff;
    heading = 'Connection lost';
    body = 'This device lost its connection to Zorgo. It will reconnect automatically — if this persists more than 1 minute, try restarting your device.';
  } else if (status === 'error') {
    Icon = TriangleAlert;
    heading = 'Something went wrong';
    body = error ?? 'An unexpected error occurred. Try restarting the app.';
  } else if (hasPendingCode) {
    Icon = QrCode;
    heading = 'Waiting for approval';
    body = 'Approve the code below in the Zorgo dashboard → Devices.';
  } else if (isExpiredOrRejected) {
    Icon = TriangleAlert;
    heading = 'Code expired';
    body = 'This code was rejected or expired. Generate a new one.';
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-primaryBg p-8">
      <div className="bg-lighterBg border border-white/10 rounded-2xl p-10 max-w-md w-full text-center flex flex-col items-center gap-4">
        <Icon size={44} className="text-white/60" />
        <h1 className="text-2xl font-semibold text-white">{heading}</h1>
        <p className="text-white/60 max-w-xs">{body}</p>

        {hasPendingCode && activation && (
          <div className="w-full bg-primaryBg border border-white/10 rounded-xl p-6">
            <div className="font-mono text-5xl tracking-widest font-bold text-white tabular-nums">
              {activation.activationCode}
            </div>
            {activation.expiresAt && (
              <p className="text-sm text-white/45 mt-2">
                Expires {new Date(activation.expiresAt).toLocaleString()}
              </p>
            )}
          </div>
        )}

        {status === 'activation_required' && !activation && (
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleActivate(false)}
            className="px-5 py-3 rounded-xl bg-white text-primaryBg font-semibold hover:bg-white/90 transition-colors disabled:opacity-50"
          >
            {loading ? 'Requesting…' : 'Generate code'}
          </button>
        )}

        {isExpiredOrRejected && (
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleActivate(true)}
            className="px-5 py-3 rounded-xl bg-white text-primaryBg font-semibold hover:bg-white/90 transition-colors disabled:opacity-50"
          >
            {loading ? 'Requesting…' : 'Generate new code'}
          </button>
        )}
      </div>
    </div>
  );
}
