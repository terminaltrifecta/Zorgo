import { diffJson } from "diff";
import { create } from "zustand";
import { devtools } from "zustand/middleware";

export interface ModalInstance {
	type: string; // specific to the app
	props: any;
	workingData?: any; // per-modal cached state
	displayStyle?: "fullscreen" | "dialog" | "sheet";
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
	setWorkingData: (data: any, index?: number) => void;
	getWorkingData: (index?: number) => any;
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
					const dismissedModal = stack[stack.length - 1];
					if (!dismissedModal) return;

					const newStack = stack.slice(0, -1);
					const parentModal = newStack[newStack.length - 1];

					// Only invalidate the parent's workingData when navigating back from a
					// fullscreen modal (e.g. leaving an editing flow). Dismissing a dialog
					// (a sub-modal overlay) should preserve the parent's in-progress state.
					if (dismissedModal.displayStyle !== "dialog" && parentModal) {
						newStack[newStack.length - 1] = {
							...parentModal,
							workingData: null,
						};
					}
					set({ stack: newStack });
				} else {
					set({ stack: [] });
				}
			},

			close: () => set({ stack: [] }),

			setWorkingData: (data: any, index: number = 0) => {

				// log working data diff from old:
				if (get().logLevel <= 1 && get().stack.length > 1) {
					const oldData = get().getWorkingData();
					const diff = diffJson(oldData, data);
					console.log("[MODAL STORE] working data diff from old:", diff);
				}

				const stack = get().stack;
				const targetIndex = stack.length - 1 - index;
				if (targetIndex < 0) return;

				const newStack = [...stack];
				newStack[targetIndex] = {
					...newStack[targetIndex],
					workingData: data,
				} as ModalInstance;
				set({ stack: newStack });
			},

			getWorkingData: (index: number = 0) => {
				const stack = get().stack;
				if (stack.length === 0) return undefined;
				return stack[stack.length - 1 - index]?.workingData;
			},
		}),
		{ name: "ModalStore" }
	)
);

/**
 * Opens a modal and settles when it leaves the stack — not on the confirm handler. A
 * backdrop or Escape dismissal calls neither handler, and a caller awaiting only the
 * confirm path would hang there forever.
 */
export function openModalAndWait(modal: ModalInstance): Promise<void> {
	return new Promise((done) => {
		const stop = useModalStore.subscribe((state) => {
			if (state.stack.length === 0) {
				stop();
				done();
			}
		});
		useModalStore.getState().openModal(modal);
	});
}

export default useModalStore;
