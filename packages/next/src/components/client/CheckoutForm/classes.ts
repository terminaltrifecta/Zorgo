import { cn } from "../ItemForm/classes";

/** Per-slot Tailwind classes for the checkout form. */
export type CheckoutFormItemClasses = Partial<{
	shell: string;
	shellInner: string;
	pageTitle: string;
	primaryButton: string;
	secondaryButton: string;
	incrementButton: string;
	surface: string;
	fieldInput: string;
	fieldContainer: string;
	fieldLabel: string;
	fieldError: string;
	statusPanel: string;
	statusTitle: string;
	statusMessage: string;
	statusMessageError: string;
	statusActions: string;
	stepSection: string;
	sectionTitle: string;
	cartList: string;
	totals: string;
	totalsRow: string;
	totalsDivider: string;
	totalsTotalRow: string;
	form: string;
	formActions: string;
	submitError: string;
	paymentSurface: string;
	steps: string;
	stepBadge: string;
	stepBadgeActive: string;
	stepBadgeInactive: string;
	stepLabel: string;
	stepLabelActive: string;
	stepLabelInactive: string;
	stepDivider: string;
	stepDividerActive: string;
	stepDividerInactive: string;
	cartLine: string;
	cartLineName: string;
	cartLineSelection: string;
	cartLinePrice: string;
	cartLineControls: string;
	cartLineQuantity: string;
	promoApplied: string;
	promoAppliedLabel: string;
	promoRow: string;
	promoInput: string;
	promoError: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeCheckoutFormItemClasses}.
 */
export const CHECKOUT_FORM_DEFAULT_ITEM_CLASSES: Required<CheckoutFormItemClasses> =
	{
		shell: "",
		shellInner: "max-w-2xl mx-auto w-full flex flex-col gap-6",
		pageTitle: "text-4xl font-extrabold text-primary text-center mb-8",
		primaryButton:
			"text-lg font-semibold px-4 py-3 rounded-xl bg-primary text-primary-foreground hover:opacity-75 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed",
		secondaryButton:
			"text-lg font-semibold px-4 py-3 rounded-xl bg-background-recessed text-foreground border-3 border-foreground/[15%] hover:opacity-75 transition-all duration-300",
		incrementButton:
			"bg-background-recessed text-foreground w-10 h-10 rounded-xl flex items-center justify-center hover:bg-foreground hover:text-background transition-all duration-300",
		surface:
			"rounded-xl bg-background-elevated border-3 border-foreground/[15%] shadow-sm",
		fieldInput:
			"w-full bg-transparent outline-none text-lg font-semibold text-foreground placeholder:opacity-50",
		fieldContainer:
			"flex flex-col gap-1 w-full p-4 rounded-xl bg-background-elevated border-3 border-foreground/[15%]",
		fieldLabel: "text-xl opacity-50 text-foreground",
		fieldError: "text-xl text-red-500",
		statusPanel: "flex flex-col gap-6 items-center text-center p-8 w-full",
		statusTitle: "text-3xl font-semibold",
		statusMessage: "text-xl max-w-md opacity-60",
		statusMessageError: "text-xl max-w-md text-red-500",
		statusActions: "w-full max-w-sm flex flex-col gap-3",
		stepSection: "flex flex-col gap-6",
		sectionTitle: "text-3xl font-semibold mt-8",
		cartList: "flex flex-col gap-3",
		totals: "flex flex-col gap-2 p-4",
		totalsRow: "flex flex-row justify-between text-xl opacity-75",
		totalsDivider: "h-[2px] bg-foreground/20 rounded-xl w-full",
		totalsTotalRow:
			"flex flex-row justify-between text-2xl font-semibold pt-2",
		form: "flex flex-col gap-4 w-full",
		formActions: "flex flex-row items-center justify-between gap-3",
		submitError: "text-sm text-red-500",
		paymentSurface: "p-4",
		steps: "flex flex-row items-center gap-2 w-full",
		stepBadge:
			"w-10 h-10 rounded-full flex items-center justify-center text-xl font-semibold transition-all duration-300",
		stepBadgeActive: "bg-foreground text-background",
		stepBadgeInactive: "bg-background-recessed text-foreground opacity-60",
		stepLabel: "text-xl transition-all duration-300",
		stepLabelActive: "font-semibold",
		stepLabelInactive: "opacity-60",
		stepDivider: "flex-1 h-[2px] transition-all duration-300",
		stepDividerActive: "bg-foreground",
		stepDividerInactive: "bg-foreground/15",
		cartLine: "flex flex-row items-start justify-between gap-4 p-4 w-full",
		cartLineName: "text-xl font-semibold text-foreground",
		cartLineSelection: "text-lg opacity-50",
		cartLinePrice: "text-lg font-semibold opacity-75",
		cartLineControls:
			"flex flex-col flex-col-reverse md:flex-row items-center gap-3 shrink-0",
		cartLineQuantity: "w-8 text-xl font-semibold text-center",
		promoApplied:
			"flex flex-row items-center justify-between gap-4 p-4 w-full",
		promoAppliedLabel: "flex-1 text-lg font-semibold",
		promoRow: "flex flex-row gap-3",
		promoInput:
			"flex-1 rounded-xl bg-background-recessed border-3 border-transparent py-3 px-4 text-lg font-semibold text-foreground placeholder:opacity-50 outline-none focus:border-foreground/15 transition-all duration-300",
		promoError: "text-xl text-red-500",
	};

export function mergeCheckoutFormItemClasses(
	overrides?: CheckoutFormItemClasses,
) {
	const d = CHECKOUT_FORM_DEFAULT_ITEM_CLASSES;
	return Object.fromEntries(
		(Object.keys(d) as Array<keyof CheckoutFormItemClasses>).map((key) => [
			key,
			cn(d[key], overrides?.[key]),
		]),
	) as Required<CheckoutFormItemClasses>;
}

/**
 * Fully-resolved classes. Every subcomponent takes this (not the partial
 * overrides) so a piece used on its own and one composed into CheckoutForm
 * merge the defaults exactly once.
 */
export type CheckoutFormSlots = Required<CheckoutFormItemClasses>;

export const CHECKOUT_FORM_SLOTS: CheckoutFormSlots =
	mergeCheckoutFormItemClasses();

/**
 * Copy for a card *hold* — a Stripe SetupIntent rather than a PaymentIntent.
 * The server issues one when the order is catering (create-payment-intent.ts
 * branches on order.is_catering): the card is saved and nothing is charged
 * until a manager confirms. Without this, checkout told the customer they had
 * paid when no money had moved.
 *
 * Defaulted and overridable: the wording is catering-shaped today, but holding
 * a card is not a catering-only idea.
 */
export interface CheckoutHoldCopy {
	submitLabel: string;
	submitLoadingLabel: string;
	successTitle: string;
	/**
	 * Called with the formatted amount, or `null` when it isn't known — the
	 * Stripe return URL only carries one if we put it there, and a hold panel
	 * that promises to charge "$0.00" is worse than one that names no figure.
	 */
	successMessage: (amount: string | null) => string;
}

export const CHECKOUT_HOLD_COPY: CheckoutHoldCopy = {
	submitLabel: "Save card & send request",
	submitLoadingLabel: "Sending\u2026",
	successTitle: "Request received",
	successMessage: (amount) =>
		amount
			? `Nothing has been charged yet. We'll confirm your request by email and charge ${amount} then.`
			: "Nothing has been charged yet. We'll confirm your request by email before charging your card.",
};
