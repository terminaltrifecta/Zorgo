'use client';

import { createContext, useContext } from 'react';
import { useKdsBoot, type KdsBoot } from './useKdsBoot';

const KdsBootContext = createContext<KdsBoot | null>(null);

export function KdsBootProvider({ children }: { children: React.ReactNode }) {
  const boot = useKdsBoot();
  return <KdsBootContext.Provider value={boot}>{children}</KdsBootContext.Provider>;
}

export function useKdsBootContext(): KdsBoot {
  const ctx = useContext(KdsBootContext);
  if (!ctx) throw new Error('useKdsBootContext must be used within KdsBootProvider');
  return ctx;
}
