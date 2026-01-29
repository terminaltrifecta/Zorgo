import { create } from "zustand";
import { supabase } from "../utils/supabase";
import { useLocationStore } from ".";
import { ReceiptConfig, ReceiptSchema } from "@shared/schemas";
import { z } from "zod";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createJSONStorage, persist } from "zustand/middleware";

interface ReceiptStore {
	receipts: ReceiptConfig[]; // all receipts attached to a specific franchise
	activeReceipt: ReceiptConfig; // receipt that is selected + being worked on
	receiptType: "kitchen" | "customer"; // type of receipt that is selected + being worked on

	setActiveReceipt: (receipt: ReceiptConfig) => void;
	initialize: () => Promise<void>;
	saveReceipt: () => Promise<void>; // saves receipt to database for the franchise id + receipt type
}

const useReceiptStore = create<ReceiptStore>()(
	persist(
		(set, get) => ({
			receipts: [],
			receiptType: "kitchen",
			activeReceipt: ReceiptSchema.parse({}),

			setActiveReceipt: (receipt: ReceiptConfig) => {
				set({ activeReceipt: receipt });
			},

			initialize: async () => {
				const franchiseId = useLocationStore.getState().franchiseId;

				const { data: rawReceipts, error: receiptsError } = await supabase
					.from("receipts")
					.select("*")
					.eq("franchise_id", franchiseId);

				if (receiptsError) {
					console.error("Error fetching receipts:", receiptsError);
					return;
				}

				const receipts = z.array(ReceiptSchema).parse(rawReceipts);

				set({ receipts });
			},

			saveReceipt: async () => {
				const franchiseId = useLocationStore.getState().franchiseId;
				const receiptType = get().receiptType;
				const receipt = get().activeReceipt;

        // parse prior to database entry to ensure integrity on input & output
        const receiptData = ReceiptSchema.parse(receipt);

				const { error } = await supabase
					.from("receipts")
					.insert({
						franchise_id: franchiseId,
						type: receiptType,
						receipt: receiptData,
					});

        if (error) {
          console.error("Error saving receipt:", error);
          return;
        }

        set({ receipts: [...get().receipts, receiptData], activeReceipt: receiptData });

      },
		}),
		{ name: "receipts", storage: createJSONStorage(() => AsyncStorage) },
	),
);

export default useReceiptStore;