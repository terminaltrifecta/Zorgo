import { supabase } from "@/app/lib/supabase";
import { Session, User, AuthChangeEvent } from "@supabase/supabase-js";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";

/*
untested auth functions but they're pulled from other apps
*/


// Constants
const REDIRECT_URLS = {
    web: "http://localhost:8081/",
    native: "zorgopos://auth/callback",
} as const;

// Helper functions
const getRedirectUrl = () => {
    return Platform.OS === "web" ? REDIRECT_URLS.web : REDIRECT_URLS.native;
};

const extractTokensFromUrl = (url: string) => {
    const parsedUrl = new URL(url);
    let params = new URLSearchParams(parsedUrl.hash.slice(1));

    if (!params.get("access_token")) {
        params = new URLSearchParams(parsedUrl.search);
    }

    return {
        accessToken: params.get("access_token"),
        refreshToken: params.get("refresh_token"),
    };
};

// Authentication functions
export const signInWithGoogle = async (): Promise<void> => {
    const redirectUrl = getRedirectUrl();

    if (Platform.OS === "web") {
        // Web OAuth flow
        const { error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
                redirectTo: redirectUrl,
                queryParams: {
                    prompt: "select_account",
                },
            },
        });

        if (error) {
            throw new Error(error.message);
        }

        // For web, the redirect will handle the rest
        return;
    } else {
        // Native OAuth flow
        const { data, error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
                redirectTo: redirectUrl,
                skipBrowserRedirect: true,
                queryParams: {
                    prompt: "select_account",
                },
            },
        });

        if (error || !data.url) {
            throw new Error(error?.message || "OAuth provider did not return a URL");
        }

        // Open browser for authentication
        const result = await WebBrowser.openAuthSessionAsync(
            data.url,
            redirectUrl
        );

        // Always dismiss browser
        WebBrowser.dismissBrowser();

        if (result.type === "success") {
            const { accessToken, refreshToken } = extractTokensFromUrl(result.url);

            if (!accessToken || !refreshToken) {
                throw new Error("Tokens not found in redirect URL");
            }

            // Set session with extracted tokens
            const { error: sessionError } = await supabase.auth.setSession({
                access_token: accessToken,
                refresh_token: refreshToken,
            });

            if (sessionError) {
                throw new Error(sessionError.message);
            }
        } else if (result.type === "cancel") {
            throw new Error("Authentication was cancelled");
        } else {
            throw new Error("Authentication failed");
        }
    }
};

export const signOut = async (): Promise<void> => {
    const { error } = await supabase.auth.signOut();

    if (error) {
        throw new Error(error.message);
    }
};

export const refreshSession = async (): Promise<Session | null> => {
    const { data, error } = await supabase.auth.refreshSession();

    if (error) {
        throw new Error(error.message);
    }

    // Session will be updated via the auth state change listener
    return data.session;
};

export const initializeAuth = async (
    onAuthStateChange?: (event: AuthChangeEvent, session: Session | null) => void
): Promise<{ session: Session | null; listener: any }> => {
    // Get initial session
    const { data, error } = await supabase.auth.getSession();

    if (error) {
        throw new Error(error.message);
    }

    // Set up auth state change listener
    const { data: listener } = supabase.auth.onAuthStateChange(
        (event: AuthChangeEvent, session: Session | null) => {
            console.log("Auth state changed:", event, session?.user?.email);

            // Call the provided callback if available
            if (onAuthStateChange) {
                onAuthStateChange(event, session);
            }
        }
    );

    return {
        session: data.session,
        listener
    };
};
