'use client';

import { useEffect } from 'react';
import useAuthStore from '@/stores/auth-store';
import useGlobalDataStore from '@/stores/global-data-store';

export default function DataProvider() {
  const { user, franchiseInfo, isInitialized: authInitialized } = useAuthStore();
  const { isInitialized: dataInitialized, isLoading: dataLoading, initializeAllData, clearData } = useGlobalDataStore();

  useEffect(() => {
    // Only proceed if auth is initialized and we have franchise info
    if (authInitialized && franchiseInfo && user) {
      // Initialize data if not already done
      if (!dataInitialized && !dataLoading) {
        console.log('🔄 Triggering centralized data loading...');
        initializeAllData(franchiseInfo);
      }
    } else if (authInitialized && !user) {
      // Clear data when user logs out
      if (dataInitialized) {
        console.log('🧹 Clearing data on logout...');
        clearData();
      }
    }
  }, [authInitialized, franchiseInfo, user, dataInitialized, dataLoading, initializeAllData, clearData]);

  // This component doesn't render anything - it just manages data loading
  return null;
} 