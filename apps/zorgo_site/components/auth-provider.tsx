'use client';

import { useEffect } from 'react';
import { initializeAuthListener } from '@/lib/auth';
import useAuthStore from '@/stores/auth-store';
import useGlobalDataStore from '@/stores/global-data-store';

export default function AuthProvider() {
  const {
    isInitialized: authInitialized,
    user,
    franchiseInfo,
  } = useAuthStore();

  const {
    isInitialized: dataInitialized,
    isLoading: dataLoading,
    initializeAllData,
    clearData,
  } = useGlobalDataStore();

  useEffect(() => {
    const unsubscribe = initializeAuthListener();

    return () => {
      if (unsubscribe && typeof unsubscribe === 'function') unsubscribe();
    };
  }, []);

  // Kick-off global data loading once auth is ready. This absorbs the responsibility of the old DataProvider.
  useEffect(() => {
    if (authInitialized && franchiseInfo && user) {
      if (!dataInitialized && !dataLoading) {
        initializeAllData(franchiseInfo);
      }
    } else if (authInitialized && !user) {
      // User signed out -> clear cached data
      if (dataInitialized) clearData();
    }
  }, [authInitialized, franchiseInfo, user, dataInitialized, dataLoading, initializeAllData, clearData]);

  return null; // This component does not render anything visible
} 