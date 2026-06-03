import { create } from "zustand";
import type { Customer, Order } from "@zorgo/universal";

interface CustomerCatalogState {
	nameInput: string;
	phoneInput: string;
	emailInput: string;
	customers: Customer[];
	lastSearchKey: string;
	selected: Customer | null;
	pastOrdersByCustomerId: Record<number, Order[]>;
	loadingPastOrdersFor: number | null;

	setNameInput: (value: string) => void;
	setPhoneInput: (value: string) => void;
	setEmailInput: (value: string) => void;
	setCustomers: (customers: Customer[]) => void;
	setLastSearchKey: (key: string) => void;
	setSelected: (customer: Customer | null) => void;
	clearSelection: () => void;
	setPastOrders: (customerId: number, orders: Order[]) => void;
	setLoadingPastOrdersFor: (customerId: number | null) => void;
	hydrateFromCartCustomer: (customer: Customer) => void;
	reset: () => void;
}

const initialState = {
	nameInput: "",
	phoneInput: "",
	emailInput: "",
	customers: [] as Customer[],
	lastSearchKey: "",
	selected: null as Customer | null,
	pastOrdersByCustomerId: {} as Record<number, Order[]>,
	loadingPastOrdersFor: null as number | null,
};

const useCustomerCatalogStore = create<CustomerCatalogState>((set) => ({
	...initialState,

	setNameInput: (nameInput) => set({ nameInput }),
	setPhoneInput: (phoneInput) => set({ phoneInput }),
	setEmailInput: (emailInput) => set({ emailInput }),
	setCustomers: (customers) => set({ customers }),
	setLastSearchKey: (lastSearchKey) => set({ lastSearchKey }),
	setSelected: (selected) => set({ selected }),
	clearSelection: () => set({ selected: null }),

	setPastOrders: (customerId, orders) =>
		set((state) => ({
			pastOrdersByCustomerId: {
				...state.pastOrdersByCustomerId,
				[customerId]: orders,
			},
			loadingPastOrdersFor: null,
		})),

	setLoadingPastOrdersFor: (loadingPastOrdersFor) =>
		set({ loadingPastOrdersFor }),

	hydrateFromCartCustomer: (customer) => {
		const name = [customer.first_name, customer.last_name]
			.filter(Boolean)
			.join(" ");

		set((state) => {
			const alreadyListed = state.customers.some(
				(c) => c.customer_id === customer.customer_id,
			);

			return {
				selected: customer,
				nameInput: name,
				phoneInput: customer.phone ?? "",
				emailInput: customer.email ?? "",
				customers: alreadyListed ? state.customers : [customer, ...state.customers],
			};
		});
	},

	reset: () => set(initialState),
}));

export default useCustomerCatalogStore;
