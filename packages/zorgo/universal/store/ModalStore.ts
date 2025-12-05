import { create } from "zustand";
import { devtools } from "zustand/middleware";

// Config for header/footer that modals set dynamically
export interface ModalConfig {
	title: string;
	description: string;
	onDelete?: () => void;
	action: {
		label: string;
		onClick: () => void;
		disabled?: boolean;
		variant?: "primary" | "modified";
	};
}

export interface ModalInstance {
	type: string; // specific to the app
	props: any;
	workingData?: any; // per-modal cached state
}

interface ModalState {
	// keeps a log of the modal stack
	stack: ModalInstance[];
	// current modal's header/footer config
	config: ModalConfig | null;

	// Navigation
	openModal: (modal: ModalInstance) => void;
	goBack: () => void;
	close: () => void;

	// Config (called by modal components)
	setConfig: (config: ModalConfig) => void;

	// Working data (called by modal components)
	setWorkingData: (data: any) => void;
	getWorkingData: () => any;
}

export const useModalStore = create<ModalState>()(
	devtools((set, get) => ({
		stack: [],
		config: null,

		openModal: (modal: ModalInstance) =>
			set({ stack: [...get().stack, modal] }),

		goBack: () => {
			const stack = get().stack;
			if (stack.length > 1) {
				set({ stack: stack.slice(0, -1), config: null });
			} else {
				set({ stack: [], config: null });
			}
		},

		close: () => set({ stack: [], config: null }),

		setConfig: (config: ModalConfig) => set({ config }),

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
	}))
);

export default useModalStore;
