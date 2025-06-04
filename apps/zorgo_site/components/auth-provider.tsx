'use client';

import { useEffect } from 'react';
import { initializeAuthListener } from '@/lib/auth';

export default function AuthProvider() {
  useEffect(() => {
    const unsubscribe = initializeAuthListener();
    // Cleanup subscription on component unmount
    return () => {
      if (unsubscribe && typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []); // Empty dependency array ensures this runs only once on mount

  return null; // This component does not render anything visible
} 