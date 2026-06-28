import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { DeviceStore } from '@zorgo/native/store';
import DeviceStatusScreen from './components/DeviceStatusScreen';

export default function DeviceStatusRoute() {
  const router = useRouter();
  const deviceStatus = DeviceStore((s) => s.status);

  useEffect(() => {
    if (deviceStatus === 'authenticated') {
      router.replace('/(tabs)');
    }
  }, [deviceStatus, router]);

  return <DeviceStatusScreen />;
}
