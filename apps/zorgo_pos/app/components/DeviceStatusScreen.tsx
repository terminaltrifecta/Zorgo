import { useEffect, useRef, useState } from 'react';
import { View, Text } from 'react-native';
import { SmartphoneDevice, QrCode, WarningTriangle, WifiOff } from 'iconoir-react-native';
import { DeviceStore } from '@zorgo/native/store';
import Button from '@zorgo/native/components/Button';

export default function DeviceStatusScreen() {
  const status = DeviceStore((s) => s.status);
  const activation = DeviceStore((s) => s.activation);
  const error = DeviceStore((s) => s.error);
  const activate = DeviceStore((s) => s.activate);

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

  let IconComp = SmartphoneDevice;
  let heading = 'Pair this device';
  let body = 'Generate an activation code and approve it in the Zorgo dashboard under Devices.';

  if (status === 'connection_error') {
    IconComp = WifiOff;
    heading = 'Connection lost';
    body = 'This device lost its connection to Zorgo. It will reconnect automatically — if this persists more than 1 minute, try restarting your device.';
  } else if (status === 'error') {
    IconComp = WarningTriangle;
    heading = 'Something went wrong';
    body = error ?? 'An unexpected error occurred. Try restarting the app.';
  } else if (hasPendingCode) {
    IconComp = QrCode;
    heading = 'Waiting for approval';
    body = 'Approve the code below in the Zorgo dashboard → Devices.';
  } else if (isExpiredOrRejected) {
    IconComp = WarningTriangle;
    heading = 'Code expired';
    body = 'This code was rejected or expired. Generate a new one.';
  }

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#1a1a24', padding: 32 }}>
      <View className="items-center gap-4 w-full max-w-xs">
        <IconComp width={44} height={44} color="rgba(255,255,255,0.6)" />
        <Text className="text-2xl font-semibold text-white text-center">{heading}</Text>
        <Text className="text-base text-white/60 text-center">{body}</Text>

        {hasPendingCode && activation && (
          <View className="w-full bg-white/5 border border-white/10 rounded-2xl p-6 items-center gap-2">
            <Text className="font-mono text-5xl font-bold text-white tracking-widest tabular-nums">
              {activation.activationCode}
            </Text>
            {activation.expiresAt && (
              <Text className="text-sm text-white/45">
                Expires {new Date(activation.expiresAt).toLocaleString()}
              </Text>
            )}
          </View>
        )}

        {status === 'activation_required' && !activation && (
          <Button
            type="action"
            label="Generate code"
            onPress={() => void handleActivate(false)}
            loading={loading}
          />
        )}

        {isExpiredOrRejected && (
          <Button
            type="action"
            label="Generate new code"
            onPress={() => void handleActivate(true)}
            loading={loading}
          />
        )}
      </View>
    </View>
  );
}
