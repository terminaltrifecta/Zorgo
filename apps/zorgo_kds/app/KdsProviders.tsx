'use client';

import { KdsBootProvider } from '@/lib/KdsBootContext';

export function KdsProviders({ children }: { children: React.ReactNode }) {
  return <KdsBootProvider>{children}</KdsBootProvider>;
}
