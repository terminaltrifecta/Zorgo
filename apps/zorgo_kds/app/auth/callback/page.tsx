'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AuthStore } from '@zorgo/universal/store/AuthStore';

export default function AuthCallbackPage() {
	const router = useRouter();
	const session = AuthStore((state) => state.session);
	const loading = AuthStore((state) => state.loading);
	const isInitialized = AuthStore((state) => state.isInitialized);

	useEffect(() => {
		// Handle OAuth callback from URL hash or query params
		if (typeof window !== 'undefined') {
			// Check if we're in Tauri and listening for protocol events
			const isTauri = typeof window !== 'undefined' && '__TAURI__' in window;
			
			if (isTauri) {
				// Listen for protocol URL events from Tauri
				const handleProtocolUrl = (event: CustomEvent<string>) => {
					const url = event.detail;
					console.log('Received protocol URL:', url);
					
					// Parse the URL to extract auth tokens
					try {
						const urlObj = new URL(url);
						const hash = urlObj.hash.slice(1); // Remove #
						const params = new URLSearchParams(hash);
						
						const accessToken = params.get('access_token');
						const refreshToken = params.get('refresh_token');
						
						if (accessToken && refreshToken) {
							// The auth listener should handle this, but we can also manually set session
							console.log('Tokens found in protocol URL');
						}
					} catch (err) {
						console.error('Error parsing protocol URL:', err);
					}
				};
				
				window.addEventListener('tauri-protocol-url', handleProtocolUrl as EventListener);
				
				return () => {
					window.removeEventListener('tauri-protocol-url', handleProtocolUrl as EventListener);
				};
			}
		}
	}, []);

	useEffect(() => {
		// Only redirect once the auth state is initialized and loading is complete.
		// This ensures the onAuthStateChange listener has had a chance to process the session.
		if (isInitialized && !loading) {
			if (session) {
				// Redirect to settings page after successful login
				router.replace('/settings');
			} else {
				// User is not logged in, redirect to home
				router.replace('/');
			}
		}
	}, [session, loading, isInitialized, router]);

	return (
		<div
			style={{
				display: 'flex',
				justifyContent: 'center',
				alignItems: 'center',
				height: '100vh',
			}}
		>
			<p>Loading, please wait...</p>
		</div>
	);
}

