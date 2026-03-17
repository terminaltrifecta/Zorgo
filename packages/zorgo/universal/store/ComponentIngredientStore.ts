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
import { useLocationStore } from "./LocationStore";

interface ComponentIngredientState {
	components: Component[];
	componentTypes: ComponentType[];
	logLevel: number;

	start: () => Promise<void>;
	addComponent: (component: Component) => Promise<void>;
	updateComponent: (component: Component) => Promise<void>;
	deleteComponent: (component_id: number) => Promise<void>;
}

const useCIStore = create<ComponentIngredientState>()(
	devtools(
		immer((set, get) => ({
			logLevel: 3, // 1 for information, 2 for warnings, 3 for errors
			components: [],
			componentTypes: [],

			start: async () => {
				// get the components
				const { data, error } = await supabase
					.from("components")
					.select("*")
					.eq("franchise_id", useLocationStore.getState().franchiseId!)
					.order("id", { ascending: true });

				if (error || !data) {
					get().logLevel <= 3 &&
						console.error("error getting components:", error);
				}

				if (get().logLevel <= 1) {
					console.log(
						"[COMPONENT INGREDIENT STORE] components:",
						JSON.stringify(data, null, 2)
					);
				}

				// get the component types
				const { data: componentTypesData, error: componentTypesError } =
					await supabase
						.from("component_types")
						.select("*")
						.order("id", { ascending: true });

				if (componentTypesError || !componentTypesData) {
					get().logLevel <= 3 &&
						console.error(
							"error getting component types:",
							componentTypesError
						);
				}

				if (get().logLevel <= 1) {
					console.log(
						"[COMPONENT INGREDIENT STORE] component types:",
						JSON.stringify(componentTypesData, null, 2)
					);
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
						franchise_id: useLocationStore.getState().franchiseId!,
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
					.eq("id", component.id)
					.eq("franchise_id", useLocationStore.getState().franchiseId!)
					.select("*");

				if (error || !data) {
					console.log("error updating component:", error);
					return;
				}

				get().logLevel <= 1 && console.log("updated component:", JSON.stringify(data, null, 2));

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
					.eq("id", component_id);

				if (error || data) {
					console.log("error deleting component:", error, "component_id:", component_id);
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
