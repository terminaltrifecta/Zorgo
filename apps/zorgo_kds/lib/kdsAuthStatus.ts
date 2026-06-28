import type { DeviceRecord } from '@zorgo/universal/interfaces';
import type { DeviceActivationState } from '@/lib/deviceAuth';
import type { DeviceStatus } from '@zorgo/universal/store/DeviceStore';

export function getKdsAuthStatusLabel({
  status,
  device,
  activation,
}: {
  status: DeviceStatus;
  device: DeviceRecord | null;
  activation: DeviceActivationState | null;
}): string {
  if (status === 'authenticated') return 'Authenticated';
  if (activation?.status === 'pending') return 'Pending activation';
  if (device?.active) return 'Registered, waiting';
  if (status === 'loading') return 'Loading…';
  if (status === 'connection_error') return 'Connection error';
  if (status === 'error') return 'Error';
  return 'Activation required';
}
