import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import useAuthStore from '@/stores/authStore';

export function useAuth(requireAuth: boolean = false) {
  const router = useRouter();
  const { 
    session, 
    user, 
    franchiseInfo, 
    loading, 
    error, 
    isInitialized 
  } = useAuthStore();

  const isAuthenticated = !!session && !!user;
  const isReady = isInitialized && !loading;

  useEffect(() => {
    // Redirect to login if authentication is required but user is not authenticated
    if (requireAuth && isReady && !isAuthenticated) {
      router.push('/auth/login');
    }
  }, [requireAuth, isReady, isAuthenticated, router]);

  return {
    session,
    user,
    franchiseInfo,
    isAuthenticated,
    isLoading: loading || !isInitialized,
    error,
    isReady
  };
} 