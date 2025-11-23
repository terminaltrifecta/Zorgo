import { MenuStore, LocationStore, API_BASE_URL } from "@zorgo/universal";
import type { Location } from "@zorgo/universal/interfaces";
import { createCartService } from "./services/cartService";
import { createPaymentService } from "./services/payment";
import { Menu } from "./components/Menu";
import { supabase } from "@zorgo/universal/utils/supabase";

export class Zorgo {
	franchiseId: number;
	cart: ReturnType<typeof createCartService>;
	payment: ReturnType<typeof createPaymentService>;
	menu: typeof Menu;

	constructor(franchiseId: number, apiKey: string) {
		this.franchiseId = franchiseId;
		
		LocationStore.getState().setFranchiseId(franchiseId);
		// MenuStore uses Zustand's setState() directly since it doesn't have a setFranchiseId method
		MenuStore.setState({ franchise_id: franchiseId });

		this.cart = createCartService();
		this.payment = createPaymentService({
			apiBaseUrl: API_BASE_URL,
		});
		this.menu = Menu;

		// Validate API key (fire-and-forget - errors logged but don't block initialization)
		this.validateApiKey(apiKey, franchiseId).catch((err) => {
			console.error("API key validation failed:", err);
		});
	}

	private async validateApiKey(apiKey: string, franchiseId: number): Promise<void> {
		const { data, error } = await supabase
			.from("api_keys")
			.select("franchise_id, allowed_domains, is_active")
			.eq("key_value", apiKey)
			.eq("is_active", true)
			.single();

		if (error || !data || data.franchise_id !== franchiseId) {
			throw new Error("Invalid API key or franchise ID");
		}

		if (data.allowed_domains && data.allowed_domains.length > 0 && typeof window !== "undefined") {
			const origin = window.location.hostname;
			const isAllowed = data.allowed_domains.some((domain: string) => {
				if (domain.startsWith("*.")) {
					const baseDomain = domain.slice(2);
					return origin === baseDomain || origin.endsWith("." + baseDomain);
				}
				return origin === domain;
			});
			if (!isAllowed) {
				throw new Error("API key not allowed for this domain");
			}
		}
	}

	async initMenu(): Promise<void> {
		MenuStore.setState({ franchise_id: this.franchiseId });
		await MenuStore.getState().start();
	}

	async initLocations(): Promise<Location[]> {
		const locations = await LocationStore.getState().getLocations();
		return locations;
	}
}

export function initializeZorgo(franchiseId: number, apiKey: string): Zorgo {
	return new Zorgo(franchiseId, apiKey);
}
