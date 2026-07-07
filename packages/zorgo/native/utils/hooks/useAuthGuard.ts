import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { supabase } from "../../../native/utils/supabase";
import { SessionStore, DeviceStore } from "../../../native/store";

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

				if (isExpired && zustandUser != null) {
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
