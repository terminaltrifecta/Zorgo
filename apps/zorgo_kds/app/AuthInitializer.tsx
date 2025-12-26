'use client';

import { useEffect } from 'react';
import { AuthStore } from '@zorgo/universal/store/AuthStore';

export default function AuthInitializer() {
  useEffect(() => {
    // Initialize auth listener on mount
    const unsubscribe = AuthStore.getState().initializeAuthListener();

    // For web, handle OAuth callback from URL hash/query params
    // For Tauri, OAuth is handled via the tauri-plugin-oauth in AuthStore
    if (typeof window !== 'undefined') {
      const isTauri = '__TAURI__' in window;
      
      if (!isTauri) {
        // Web: Check if we have auth tokens in the URL
        const hash = window.location.hash;
        const search = window.location.search;
        
        if (hash || search) {
          // Supabase will automatically detect and handle this via detectSessionInUrl
          const urlParams = new URLSearchParams(hash.slice(1) || search.slice(1));
          if (urlParams.get('access_token') || urlParams.get('code')) {
            console.log('[Zorgo Web] OAuth callback detected in URL');
          }
        }
      }
    }

    return unsubscribe;
  }, []);

  return null;
}

