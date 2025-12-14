import { create } from "zustand";
import { devtools } from "zustand/middleware";

export interface ModalInstance {
	type: string; // specific to the app
	props: any;
	workingData?: any; // per-modal cached state
}

interface ModalState {
	// keeps a log of the modal stack
	stack: ModalInstance[];

	// Navigation
	openModal: (modal: ModalInstance) => void;
	goBack: () => void;
	close: () => void;

	// Working data (called by modal components)
	setWorkingData: (data: any) => void;
	getWorkingData: () => any;
	clearParentChanges: () => void;
}

export const useModalStore = create<ModalState>()(
	devtools((set, get) => ({
		stack: [],

		openModal: (modal: ModalInstance) =>
			set({ stack: [...get().stack, modal] }),

		goBack: () => {
			const stack = get().stack;
			if (stack.length > 1) {
				set({ stack: stack.slice(0, -1) });
			} else {
				set({ stack: [] });
			}
		},

		close: () => set({ stack: [] }),

		setWorkingData: (data: any) => {
			const stack = get().stack;
			if (stack.length === 0) return;

			const newStack = [...stack];
			newStack[newStack.length - 1] = {
				...newStack[newStack.length - 1],
				workingData: data,
			};
			set({ stack: newStack });
		},

		getWorkingData: () => {
			const stack = get().stack;
			if (stack.length === 0) return undefined;
			return stack[stack.length - 1].workingData;
		},

		clearParentChanges: () => {
			const stack = get().stack;
			if (stack.length < 2) return;

			const newStack = [...stack];
			newStack[newStack.length - 2] = {
				...newStack[newStack.length - 2],
				workingData: undefined,
			};
			set({ stack: newStack });
		},
	}), { name: "ModalStore" })
);

export default useModalStore;
