import { useEffect, useRef } from "react"
import { SessionStore } from "@zorgo/native/store"
import { supabase } from "@zorgo/native/utils/supabase";
import MenuStore from "@zorgo/universal/store/MenuStore";
import { BrandingStore, CartStore, LocationStore, useLocationStore } from "@zorgo/universal/store";
import { View } from "react-native";

export function Mount(){

    const franchiseId = useLocationStore((state) => state.franchiseId);
	const locationId = useLocationStore((state) => state.selectedLocation?.location_id);
	const user = SessionStore((state) => state.user);

	// these start right away so user can select a location
	useEffect(() => {
		LocationStore.getState().setSupabaseClient(supabase);
		SessionStore.getState().start();
	}, []);

	// get locations + franchises once logged in
	useEffect(() => {
		if (user) {
			LocationStore.getState().initialize(user);
		}
	}, [user]);

	// menu store locked behind selected franchise id
	useEffect(() => {
		if (!franchiseId) {
			return;
		}
		
        MenuStore.getState().setFranchiseId(franchiseId);
		MenuStore.getState().start();
        BrandingStore.getState().initialize();
        
	}, [franchiseId]);

	useEffect(() => {
		if (locationId) {
			CartStore.getState().setLocationId(locationId);
		}
	}, [locationId]);

	return <View/>;
}


export default Mount;