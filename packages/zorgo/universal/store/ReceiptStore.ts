import { create } from "zustand";
import { supabase } from "../utils/supabase";
import { useLocationStore } from ".";
import { Receipt, ReceiptConfig, ReceiptSchema } from "../schemas";
import { z } from "zod";
import { getStorage } from "../utils/misc";
import { createJSONStorage, devtools, persist } from "zustand/middleware";

interface ReceiptStore {
	logLevel: number;

	receipts: Receipt[];
	activeReceipt: Receipt;
	receiptType: Receipt["type"];

	setActiveReceipt: (receipt: ReceiptConfig) => void;
	setReceiptType: (type: Receipt["type"]) => void;
	initialize: () => Promise<void>;
	saveReceipt: () => Promise<void>;
}

const useReceiptStore = create<ReceiptStore>()(
	devtools(
		persist(
			(set, get) => ({
				logLevel: 1, // 1 for information, 2 for warnings, 3 for errors

				receipts: [],
				receiptType: "kitchen",
				activeReceipt: ReceiptSchema.parse({}),

				setActiveReceipt: (receipt: ReceiptConfig) => {
					const franchiseId = useLocationStore.getState().franchiseId;
					const currentActive = get().activeReceipt;

					set({
						activeReceipt: {
							...currentActive,
							franchise_id: franchiseId || currentActive.franchise_id || -1,
							type: get().receiptType,
							config: receipt,
						},
					});
				},

				setReceiptType: (type: Receipt["type"]) => {
					set({ receiptType: type });

					get().logLevel <= 1 &&
						console.log("[RECEIPT STORE] setting receipt type", type);

					const updatedReceipt = get().receipts.find((r) => r.type === type);

					// if no receipt is found, it will set it to a default receipt
					const receipt = ReceiptSchema.parse(updatedReceipt || {});

					set({ activeReceipt: receipt });
				},

				initialize: async () => {
					const franchiseId = useLocationStore.getState().franchiseId;

					const { data: rawReceipts, error: receiptsError } = await supabase
						.from("receipts")
						.select("*")
						.eq("franchise_id", franchiseId);

					if (receiptsError || !rawReceipts) {
						if (get().logLevel <= 3) {
							console.log(
								"[RECEIPT STORE] No receipts founds. Using defaults:",
								receiptsError,
							);
						}
					}

					// stash the receipts in the store
					const receipts = z.array(ReceiptSchema).parse(rawReceipts || []);

					set({ receipts });

					// set the active receipt to the receipt with the same type as the receipt type
					const receipt = receipts.find((r) => r.type === get().receiptType);

					if (receipt) {
						set({ activeReceipt: receipt });
					} else {
						set({ activeReceipt: ReceiptSchema.parse({}) }); // on the case that they switch franchises
					}
				},

				saveReceipt: async () => {
					const franchiseId = useLocationStore.getState().franchiseId;
					const receiptType = get().receiptType;
					const receipt = get().activeReceipt;

					// parse prior to database entry to ensure integrity on input & output
					const receiptData = ReceiptSchema.parse(receipt);

					const existingReceipt = get().receipts.find(
						(r) => r.type === receiptType,
					);

					const path = existingReceipt ? "update" : "create";

					if (path == "update") {
						const { error: updateError } = await supabase
							.from("receipts")
							.update({
								config: receiptData.config,
							})
							.eq("id", existingReceipt?.id);

						if (updateError) {
							get().logLevel <= 3 &&
								console.error("Error UPDATING receipt:", updateError);
							return;
						}

						return;
					} //

					const { data: createdReceipt, error: createError } = await supabase
						.from("receipts")
						.insert({
							franchise_id: franchiseId,
							type: receiptType,
							config: receiptData.config,
						})
						.select("*")
						.single();

					if (createError) {
						get().logLevel <= 3 &&
							console.error("Error CREATING receipt:", createError);
						return;
					}

					// either add it to the receipts array or update the existing receipt
					if (path == "create") {
						get().logLevel <= 1 &&
							console.log(
								"[RECEIPT STORE] Adding new receipt to store:",
								JSON.stringify(createdReceipt, null, 2),
								"parsed:",
								JSON.stringify(ReceiptSchema.parse(createdReceipt), null, 2),
							);

						set({
							receipts: [
								...get().receipts,
								ReceiptSchema.parse(createdReceipt), // add new receipt with id
							],
						});
					} else if (path == "update") {
						// update the existing receipt
						set({
							receipts: get().receipts.map((receipt) =>
								receipt.id === existingReceipt?.id ? receiptData : receipt,
							),
						});
					}
				},
			}),
			{
				name: "receiptStore", // Bump version to invalidate old cache
				storage: createJSONStorage(() => getStorage()),
				partialize: (state) => {
					return {
						activeReceipt: state.activeReceipt,
					};
				},
			},
		),
		{
			name: "ReceiptStore",
		},
	),
);

export default useReceiptStore;
