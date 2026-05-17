import { diffJson } from "diff";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

export interface ModalInstance {
	type: string; // specific to the app
	props: any;
	workingData?: any; // per-modal cached state
	displayStyle?: "fullscreen" | "dialog";
}

interface ModalState {
	// keeps a log of the modal stack
	stack: ModalInstance[];
	logLevel: number;

	// Navigation
	openModal: (modal: ModalInstance) => void;
	goBack: () => void;
	close: () => void;

	// Working data (called by modal components)
	setWorkingData: (data: any) => void;
	getWorkingData: () => any;
}

export const useModalStore = create<ModalState>()(
	devtools(
		(set, get) => ({
			logLevel: 4, // 1 for information, 2 for warnings, 3 for errors
			stack: [],

			openModal: (modal: ModalInstance) =>
				set({ stack: [...get().stack, modal] }),

			goBack: () => {
				const stack = get().stack;
				if (stack.length > 1) {
					const newStack = stack.slice(0, -1);

					// Always invalidate the modal we're going back to so it re-initializes
					// from the latest source of truth (DB refresh) on mount.
					newStack[newStack.length - 1] = {
						...newStack[newStack.length - 1],
						workingData: null,
					} as ModalInstance;
					set({ stack: newStack });
				} else {
					set({ stack: [] });
				}
			},

			close: () => set({ stack: [] }),

			setWorkingData: (data: any) => {

				// log working data diff from old:
				if (get().logLevel <= 1 && get().stack.length > 1) {
					const oldData = get().getWorkingData();
					const diff = diffJson(oldData, data);
					console.log("[MODAL STORE] working data diff from old:", diff);
				}
				
				const stack = get().stack;
				if (stack.length === 0) return;

				const newStack = [...stack];
				newStack[newStack.length - 1] = {
					...newStack[newStack.length - 1],
					workingData: data,
				} as ModalInstance;
				set({ stack: newStack });
			},

			getWorkingData: () => {
				const stack = get().stack;
				if (stack.length === 0) return undefined;
				return stack[stack.length - 1]?.workingData;
			},
		}),
		{ name: "ModalStore" }
	)
);

export default useModalStore;
