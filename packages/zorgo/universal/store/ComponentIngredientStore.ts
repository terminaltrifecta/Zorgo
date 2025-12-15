import { create } from "zustand";
import {
	Order,
	OrderItem,
	Customer,
	Component,
	ComponentType,
} from "../interfaces";
import { supabase } from "../utils/supabase";
import { immer } from "zustand/middleware/immer";
import { devtools } from "zustand/middleware";
import { calculateOrderTotal } from "../utils/priceUtils";
import { AuthStore } from "./AuthStore";

interface ComponentIngredientState {
	components: Component[];
	componentTypes: ComponentType[];

	start: () => Promise<void>;
	addComponent: (component: Component) => Promise<void>;
	updateComponent: (component: Component) => Promise<void>;
	deleteComponent: (component_id: number) => Promise<void>;
}

const useCIStore = create<ComponentIngredientState>()(
	devtools(
		immer((set, get) => ({
			components: [],
			componentTypes: [],

			start: async () => {
				// get the components
				const { data, error } = await supabase
					.from("components")
					.select("*")
					.eq("franchise_id", AuthStore.getState().franchiseId!)
					.order("id", { ascending: true });

				if (error || !data) {
					console.log("error getting components:", error);
				}

				// get the component types
				const { data: componentTypesData, error: componentTypesError } =
					await supabase
						.from("component_types")
						.select("*")
						.order("id", { ascending: true });

				if (componentTypesError || !componentTypesData) {
					console.log("error getting component types:", componentTypesError);
				}

				set(
					(state) => {
						state.components = data as Component[];
						state.componentTypes = componentTypesData as ComponentType[];
					},
					false,
					"start"
				);
			},

			addComponent: async (component: Component) => {
				console.log(
					"addComponent called with:",
					JSON.stringify(component, null, 2)
				);

				const { data, error } = await supabase
					.from("components")
					.insert({
						...component,
						franchise_id: AuthStore.getState().franchiseId!,
						id: undefined,
					})
					.select();

				if (error || !data) {
					console.log("error adding component:", error);
					return;
				}

				set((state) => {
					state.components.push(component);
				});
			},
			updateComponent: async (component: Component) => {
				const { data, error } = await supabase
					.from("components")
					.update(component)
					.eq("component_id", component.id)
					.select();

				if (error || !data) {
					console.log("error updating component:", error);
					return;
				}

				set((state) => {
					state.components = state.components.map((c) =>
						c.id === component.id ? component : c
					);
				});
			},
			deleteComponent: async (component_id: number) => {
				const { data, error } = await supabase
					.from("components")
					.delete()
					.eq("component_id", component_id);

				if (error || !data) {
					console.log("error deleting component:", error);
					return;
				}

				set((state) => {
					state.components.splice(
						state.components.findIndex((c) => c.id === component_id),
						1
					);
				});
			},
		})),
		{ name: "ComponentIngredientStore" }
	)
);

export default useCIStore;
