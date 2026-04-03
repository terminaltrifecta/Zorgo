import { MenuStore, LocationStore } from "@zorgo/universal";
import type { Location } from "@zorgo/universal/interfaces";
import { createCartService } from "./services/cartService";
import { createPaymentService } from "./services/payment";
import { createRecommendationService } from "./services/recommendationService";
import { Menu } from "./components/menu/Menu";
import { supabase } from "@zorgo/universal/utils/supabase";

export class Zorgo {
	franchiseId: number;
	cart: ReturnType<typeof createCartService>;
	payment: ReturnType<typeof createPaymentService>;
	recommendations: ReturnType<typeof createRecommendationService>;
	menu: typeof Menu;
	private _initialized: boolean = false;

	constructor(franchiseId: number) {
		this.franchiseId = franchiseId;

		// Set franchiseId on window for persistence scoping
		if (typeof window !== "undefined") {
			(window as any).__ZORGO_FRANCHISE_ID__ = franchiseId;
		}

		LocationStore.getState().setFranchiseId(franchiseId);
		// MenuStore uses Zustand's setState() directly since it doesn't have a setFranchiseId method
		MenuStore.setState({ franchiseId: franchiseId });

		this.cart = createCartService();
		// Don't pass apiBaseUrl - let service determine based on NODE_ENV
		this.payment = createPaymentService();
		this.recommendations = createRecommendationService();
		this.menu = Menu;
	}

	async initialize(apiKey: string): Promise<void> {
		if (this._initialized) {
			return;
		}

		// Validate API key - MUST succeed or throw error
		await this.validateApiKey(apiKey, this.franchiseId);

		// Re-create services with API key for authenticated backend calls
		this.cart = createCartService({ apiKey });
		this.payment = createPaymentService({ apiKey });
		this.recommendations = createRecommendationService({ apiKey });

		this._initialized = true;
	}

	private async validateApiKey(
		apiKey: string,
		franchiseId: number
	): Promise<void> {
		const { data, error } = await supabase
			.from("api_keys")
			.select("franchise_id, allowed_domains, is_active")
			.eq("key_value", apiKey)
			.eq("is_active", true)
			.single();

		if (error || !data || data.franchise_id !== franchiseId) {
			throw new Error("Invalid API key or franchise ID");
		}

		if (
			data.allowed_domains &&
			data.allowed_domains.length > 0 &&
			typeof window !== "undefined"
		) {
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
		MenuStore.setState({ franchiseId: this.franchiseId });
		await MenuStore.getState().start();
	}

	async initLocations(): Promise<Location[]> {
		const locations = await LocationStore.getState().fetchLocations();
		return locations;
	}
}

export async function initializeZorgo(
	franchiseId: number,
	apiKey: string
): Promise<Zorgo> {
	const instance = new Zorgo(franchiseId);
	await instance.initialize(apiKey);
	return instance;
}
