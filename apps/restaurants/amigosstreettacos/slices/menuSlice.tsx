import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import {
	CategoryData,
	MenuItemData,
	Component,
	Rule,
	LocationData,
} from "../app/interfaces";

export interface MenuState {
	menuItems: MenuItemData[];
	categories: CategoryData[];
	components: Component[];
	rules: Rule[];
	popularItems: MenuItemData[];
	hours: LocationData;
}

export const menuSlice = createSlice({
	name: "Menu",
	initialState: {
		menuItems: [],
		categories: [],
		components: [],
		rules: [],
		popularItems: [],
		hours: {
			location_id: 0,
			name: "",
			force_close: false,
			monday_open: "",
			monday_close: "",
			tuesday_open: "",
			tuesday_close: "",
			wednesday_open: "",
			wednesday_close: "",
			thursday_open: "",
			thursday_close: "",
			friday_open: "",
			friday_close: "",
			saturday_open: "",
			saturday_close: "",
			sunday_open: "",
			sunday_close: "",
		},
	},
	reducers: {
		setPopularItems: (
			state: MenuState,
			{ payload }: PayloadAction<MenuItemData[]>
		) => {
			state.popularItems = payload;
		},

		setMenuItems: (
			state: MenuState,
			{ payload }: PayloadAction<MenuItemData[]>
		) => {
			state.menuItems = payload as MenuItemData[];
		},
		setCategories: (
			state: MenuState,
			{ payload }: PayloadAction<CategoryData[]>
		) => {
			state.categories = payload;
		},
		setComponents: (
			state: MenuState,
			{ payload }: PayloadAction<Component[]>
		) => {
			state.components = payload;
		},
		setRules: (state: MenuState, { payload }: PayloadAction<Rule[]>) => {
			state.rules = payload;
		},
		setHours: (state: MenuState, { payload }: PayloadAction<LocationData>) => {
			state.hours = payload;
		},

	},
});

export const {
	setPopularItems,
	setMenuItems,
	setCategories,
	setComponents,
	setRules,
	setHours,
} = menuSlice.actions;

export default menuSlice.reducer;
