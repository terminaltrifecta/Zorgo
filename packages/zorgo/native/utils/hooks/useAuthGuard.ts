import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { supabase } from "../../../native/utils/supabase";
import { SessionStore, DeviceStore } from "../../../native/store";
import LogStore from "../../../universal/store/LogStore";

/**
 * Verifies the Supabase session is live whenever the app returns to the
 * foreground. If the session is absent or expired, forces a recovery via
 * SessionStore.resolveDeviceSession so the auth guard in Mount.tsx reflects
 * reality rather than stale Zustand state.
 *
 * This closes the failure mode where the client "thinks" it is authenticated
 * (SessionStore.user is non-null from Zustand persistence) but Supabase has
 * already invalidated the session.
 */
export function useAuthGuard() {
	const checking = useRef(false);

	useEffect(() => {
		const checkSession = async () => {
			if (checking.current) return;
			checking.current = true;
			try {
				const {
					data: { session },
				} = await supabase.auth.getSession();
				const nowSecs = Math.floor(Date.now() / 1000);
				const isExpired =
					session == null ||
					(session.expires_at != null && session.expires_at < nowSecs + 60);
				const zustandUser = SessionStore.getState().user;

				const sessionState: "null" | "expired" | "valid" =
					session == null ? "null" : isExpired ? "expired" : "valid";

				LogStore.getState().track("auth_session_snapshot", {
					has_access_token: session != null,
					access_token_seconds_remaining:
						session?.expires_at != null ? session.expires_at - nowSecs : null,
					has_refresh_token: session?.refresh_token != null,
					zustand_user_id: zustandUser?.id ?? null,
					session_user_id: session?.user?.id ?? null,
					zustand_matches_session: zustandUser?.id === session?.user?.id,
					device_id: DeviceStore.getState().device?.device_id ?? null,
				});

				if (isExpired && zustandUser != null) {
					LogStore.getState().warn(
						"[AuthGuard] Session absent or expiring — triggering recovery",
					);
					LogStore.getState().track("auth_guard_stale_session", {
						zustand_user_id: zustandUser.id,
						session_state: sessionState,
						expires_at_unix: session?.expires_at ?? null,
						seconds_remaining:
							session?.expires_at != null ? session.expires_at - nowSecs : null,
					});
					LogStore.getState().flushNow();
					await SessionStore.getState().resolveDeviceSession(
						DeviceStore.getState().device,
					);
				}
			} finally {
				checking.current = false;
			}
		};

		void checkSession();

		const sub = AppState.addEventListener("change", (state) => {
			if (state === "active") void checkSession();
		});

		return () => sub.remove();
	}, []);
}
