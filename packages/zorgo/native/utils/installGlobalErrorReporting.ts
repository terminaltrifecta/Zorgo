import { ErrorUtils } from "react-native";
import useLogStore from "../../universal/store/LogStore";

/**
 * Forwards JS fatal errors and (where supported) unhandled promise rejections to
 * LogStore.reportError so they can be flushed as system_error interactions.
 * Call once after the app has a device/signature; unregister on cleanup.
 */
export function installGlobalErrorReporting(): () => void {
	const previous = ErrorUtils.getGlobalHandler();
	ErrorUtils.setGlobalHandler((error: Error, isFatal?: boolean) => {
		try {
			void useLogStore.getState().reportError(error, Boolean(isFatal));
		} catch {
			/* never block the default handler */
		}
		previous?.(error, isFatal);
	});

	const g = globalThis as typeof globalThis & {
		onunhandledrejection?: ((e: { reason?: unknown }) => void) | null;
	};
	const prevRejection = g.onunhandledrejection;
	g.onunhandledrejection = (event: { reason?: unknown }) => {
		try {
			const reason = event?.reason;
			const err =
				reason instanceof Error
					? reason
					: new Error(
							typeof reason === "string"
								? reason
								: "Unhandled promise rejection",
						);
			void useLogStore.getState().reportError(err, false);
		} catch {
			/* ignore */
		}
		prevRejection?.(event);
	};

	return () => {
		ErrorUtils.setGlobalHandler(previous);
		g.onunhandledrejection = prevRejection ?? undefined;
	};
}
