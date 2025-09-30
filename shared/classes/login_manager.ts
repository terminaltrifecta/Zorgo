import { SupabaseClient, Session, User } from "@supabase/supabase-js";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";

/*
export interface LoginStatePort<TMenuItem, TCategory> {

}
*/

export interface AuthStatePort {
    setUser(user: User | null): void;
    setIsLoggedIn(isLoggedIn: boolean): void;
}

export class LoginManager<TStore extends AuthStatePort> {

    private readonly REDIRECT_URLS = {
        web: "http://localhost:8081/",
        native: "zorgopos://auth/callback",
    } as const;
    private readonly supabase: SupabaseClient<any>;
    private readonly store: TStore;
    private authSubscription: { unsubscribe: () => void } | null = null;

    constructor(opts: {
        supabase: SupabaseClient<any>;
        store: TStore;
    }) {
        this.supabase = opts.supabase;
        this.store = opts.store;
    }

    public async start(): Promise<void> {
        await this.initializeAuth();
    }

    public async stop(): Promise<void> {
        this.authSubscription?.unsubscribe();
        this.authSubscription = null;
    }

    // ===========================================
    // LOGIN/LOGOUT
    // ===========================================

    public async signIn(): Promise<void> {
        const redirectUrl = this.getRedirectUrl();

        if (Platform.OS === "web") {
            const { error } = await this.supabase.auth.signInWithOAuth({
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
            const { data, error } = await this.supabase.auth.signInWithOAuth({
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

            const result = await WebBrowser.openAuthSessionAsync(
                data.url,
                redirectUrl
            );

            WebBrowser.dismissBrowser();

            if (result.type === "success") {
                const { accessToken, refreshToken } = this.extractTokensFromUrl(result.url);

                if (!accessToken || !refreshToken) {
                    throw new Error("Tokens not found in redirect URL");
                }

                // Set session with extracted tokens
                const { error: sessionError } = await this.supabase.auth.setSession({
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

    public async signOut(): Promise<void> {
        const { error } = await this.supabase.auth.signOut();

        if (error) {
            throw new Error(error.message);
        }
    };

    // ===========================================
    // LOGIN HELPER FUNCTIONS
    // ===========================================

    private getRedirectUrl = () => {
        return Platform.OS === "web" ? this.REDIRECT_URLS.web : this.REDIRECT_URLS.native;
    };

    private extractTokensFromUrl = (url: string) => {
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


    private initializeAuth = async () => {
        const { data: { subscription } } = this.supabase.auth.onAuthStateChange(async (event, nextSession) => {
            switch (event) {
                case "INITIAL_SESSION": {
                    this.store.setUser(nextSession?.user ?? null);
                    this.store.setIsLoggedIn(!!nextSession?.user);
                    console.log("INITIAL_SESSION", nextSession?.user?.email);
                    break;
                }
                case "SIGNED_IN": {
                    this.store.setUser(nextSession?.user ?? null);
                    this.store.setIsLoggedIn(true);
                    console.log("SIGNED_IN", nextSession?.user?.email);
                    break;
                }
                case "TOKEN_REFRESHED": {
                    console.log("TOKEN_REFRESHED", nextSession?.user?.email);
                    break;
                }
                case "USER_UPDATED": {
                    this.store.setUser(nextSession?.user ?? null);
                    this.store.setIsLoggedIn(true);
                    console.log("USER_UPDATED", nextSession?.user?.email);
                    break;
                }
                case "SIGNED_OUT": {
                    this.store.setUser(null);
                    this.store.setIsLoggedIn(false);
                    console.log("SIGNED_OUT", nextSession?.user?.email);
                    break;
                }
                default: {
                    console.log("other unhandled event", event);
                    break;
                }
            }
        });

        this.authSubscription = subscription;
    }


    private async refreshSession(): Promise<Session | null> {
        const { data, error } = await this.supabase.auth.refreshSession();

        if (error) {
            throw new Error(error.message);
        }

        return data.session;
    };




}



