import { create } from "zustand";
import { User } from "@supabase/supabase-js";
import { supabase } from "../utils/supabase";
import { Location } from "../interfaces";
import { devtools, persist, createJSONStorage } from "zustand/middleware";

interface ModalInstance {
	type: string; // specific to the app
	props: any;
}

interface ModalState {
	// keeps a log of the modal stack
	stack: ModalInstance[];

	openModal: (modal: ModalInstance) => void;
	goBack: () => void;
	close: () => void;
}

export const useModalStore = create<ModalState>()(
	devtools((set, get) => ({
		stack: [],
		openModal: (modal: ModalInstance ) => set({ stack: [...get().stack, modal] }),
		goBack: () => set({ stack: get().stack.slice(0, -1) }), // remove the last modal from the stack and set the open modal to that
		close: () => set({ stack: [] }), // close the modal and clear the stack
	}))
);

export default useModalStore;
