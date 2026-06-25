import type { User } from '@supabase/supabase-js';
import type { DeviceRecord } from '@zorgo/universal/interfaces';
import type { DeviceActivationState } from './deviceAuth';
import type { KdsBootStatus } from '@/store/kdsDeviceStore';

export function getKdsAuthStatusLabel({
  status,
  user,
  device,
  activation,
}: {
  status: KdsBootStatus;
  user: User | null;
  device: DeviceRecord | null;
  activation: DeviceActivationState | null;
}): string {
  if (user && status === 'authenticated') return 'Authenticated';
  if (status === 'signed_out' && device?.active) return 'Signed out';
  if (activation?.status === 'pending') return 'Pending activation';
  if (device?.active) return 'Registered, waiting on sign-in';
  if (status === 'loading') return 'Loading…';
  if (status === 'error') return 'Error';
  return 'Activation required';
}
