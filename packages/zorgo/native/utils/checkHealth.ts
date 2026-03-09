import SessionStore from "../store/SessionStore";
import StripeStore from "../store/StripeStore";
import MenuStore from "../../universal/store/MenuStore";
import LocationStore from "../../universal/store/LocationStore";
import OrderStore from "../../universal/store/OrderStore";

export function checkKioskHealth(): string {
	if (!SessionStore.getState().user) return "Not authenticated";
	if (!LocationStore.getState().selectedLocation) return "No location selected";
	if (!MenuStore.getState().items.length) return "Menu not loaded";
	if (!MenuStore.getState().categories.length) return "Categories not loaded";
	if (!StripeStore.getState().connectedReader) return "No reader connected";
	return "healthy";
};

export function checkPosHealth(): string {
	if (!SessionStore.getState().user) return "Not authenticated";
	if (!LocationStore.getState().selectedLocation) return "No location selected";
	if (!MenuStore.getState().items.length) return "Menu not loaded";
	if (!MenuStore.getState().categories.length) return "Categories not loaded";
	if (!StripeStore.getState().connectedReader) return "No reader connected";
	if (!OrderStore.getState().channel) return "Order listener not active";
	return "healthy";
};