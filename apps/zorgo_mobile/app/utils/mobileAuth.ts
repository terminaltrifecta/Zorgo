import * as WebBrowser from "expo-web-browser";
import * as AuthSession from "expo-auth-session";
import * as QueryParams from "expo-auth-session/build/QueryParams";
import { AuthStore } from "@zorgo";
import { supabase } from "@zorgo/universal/utils/supabase";

async function createSessionFromUrl(url: string) {
    const { params, errorCode } = QueryParams.getQueryParams(url);

    if (errorCode) {
        throw new Error(errorCode);
    }

    if (params.code) {
        const { data, error } = await supabase.auth.exchangeCodeForSession(
            params.code,
        );
        if (error) throw error;
        await AuthStore.getState().setSession(data.session);
        return;
    }

    if (params.access_token && params.refresh_token) {
        const { data, error } = await supabase.auth.setSession({
            access_token: params.access_token,
            refresh_token: params.refresh_token,
        });
        if (error) throw error;
        await AuthStore.getState().setSession(data.session);
        return;
    }

    throw new Error("No auth credentials returned from Google sign-in");
}

let preferAccountPickerOnNextSignIn = false;

export function markPreferAccountPickerOnNextSignIn() {
    preferAccountPickerOnNextSignIn = true;
}

export async function signInWithGoogleMobile(options?: {
    forceAccountReselection?: boolean;
}) {
    const { setLoading, setError } = AuthStore.getState();
    setLoading(true);
    setError(null);

    const forceAccountReselection =
        options?.forceAccountReselection ?? preferAccountPickerOnNextSignIn;
    preferAccountPickerOnNextSignIn = false;

    try {
        const redirectTo = AuthSession.makeRedirectUri({
            scheme: "zorgomobile",
        });

        const oauthOptions: {
            redirectTo: string;
            skipBrowserRedirect: boolean;
            queryParams?: { prompt: string };
        } = {
            redirectTo,
            skipBrowserRedirect: true,
        };

        if (forceAccountReselection) {
            oauthOptions.queryParams = { prompt: "select_account" };
        }

        const { data, error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: oauthOptions,
        });

        if (error) throw error;
        if (!data.url) throw new Error("Missing Google OAuth URL");

        const result = await WebBrowser.openAuthSessionAsync(
            data.url,
            redirectTo,
        );

        if (result.type === "success") {
            await createSessionFromUrl(result.url);
        }
    } catch (err) {
        console.error("[Mobile Auth] Google sign-in failed:", err);
        setError(err instanceof Error ? err : new Error(String(err)));
    } finally {
        setLoading(false);
    }
}
