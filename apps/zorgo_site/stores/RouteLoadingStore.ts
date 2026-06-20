import { create } from "zustand";
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";

interface RouteLoadingState {
	isRouteLoading: boolean;
	setRouteLoading: (loading: boolean) => void;
}

export const useRouteLoadingStore = create<RouteLoadingState>((set) => ({
	isRouteLoading: false,
	setRouteLoading: (loading) => set({ isRouteLoading: loading }),
}));

export function navigateWithLoading(
	router: AppRouterInstance,
	path: string,
	options?: { replace?: boolean },
) {
	useRouteLoadingStore.getState().setRouteLoading(true);
	if (options?.replace) {
		router.replace(path);
	} else {
		router.push(path);
	}
}
