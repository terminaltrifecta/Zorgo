import { useEffect } from "react";
import SessionStore from "@zorgo/native/store/SessionStore";
import { supabase } from "@zorgo/native/utils/supabase";
import LocationStore from "@zorgo/universal/store/LocationStore";

/**
 * Mobile auth bootstrap: same SessionStore OAuth as POS, without device activation.
 */
export function Mount() {
    const user = SessionStore((state) => state.user);

    useEffect(() => {
        const init = async () => {
            LocationStore.getState().setSupabaseClient(supabase);
            SessionStore.setState({ timeInitialized: new Date() });
            SessionStore.getState().authStateChangeHandler();

            SessionStore.setState({ authBootstrapStatus: "loading" });

            const { data, error } = await supabase.auth.getSession();
            if (error) {
                console.error("[Mobile] Session recovery failed:", error.message);
            }

            const sessionUser = data.session?.user ?? null;
            SessionStore.setState({
                user: sessionUser,
                authBootstrapStatus: sessionUser
                    ? "authenticated"
                    : "activation_required",
            });
        };

        void init();

        return () => {
            SessionStore.getState().cleanup();
        };
    }, []);

    useEffect(() => {
        if (!user) return;
        void LocationStore.getState()
            .initialize({ user })
            .catch((err) =>
                console.error("[Mobile] LocationStore.initialize failed:", err),
            );
    }, [user?.id]);

    return null;
}

export default Mount;
