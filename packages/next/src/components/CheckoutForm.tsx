"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
	Elements,
	PaymentElement,
	useElements,
	useStripe,
} from "@stripe/react-stripe-js";
import { Minus, Pencil, Plus } from "lucide-react";
import {
	useCart,
	useCustomer,
	useLocation,
	useModal,
	usePayment,
	usePromotions,
} from "@zorgo/universal/hooks/hooks";
import {
	DynamicFormShell,
	NameFields,
	PhoneField,
	EmailField,
	FieldError,
	CheckboxField,
	SubmitButton,
} from "@zorgo/universal/components/Form";
import type { Customer, OrderItem } from "@zorgo/universal/interfaces";

function money(cents: number) {
	return `$${(cents / 100).toFixed(2)}`;
}

function cn(...parts: Array<string | undefined | false>) {
	return parts.filter(Boolean).join(" ");
}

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
		statusPanel:
			"flex flex-col gap-6 items-center text-center p-8 w-full",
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
		cartLine:
			"flex flex-row items-start justify-between gap-4 p-4 w-full",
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
	return {
		shell: cn(d.shell, overrides?.shell),
		shellInner: cn(d.shellInner, overrides?.shellInner),
		pageTitle: cn(d.pageTitle, overrides?.pageTitle),
		primaryButton: cn(d.primaryButton, overrides?.primaryButton),
		secondaryButton: cn(d.secondaryButton, overrides?.secondaryButton),
		incrementButton: cn(d.incrementButton, overrides?.incrementButton),
		surface: cn(d.surface, overrides?.surface),
		fieldInput: cn(d.fieldInput, overrides?.fieldInput),
		fieldContainer: cn(d.fieldContainer, overrides?.fieldContainer),
		fieldLabel: cn(d.fieldLabel, overrides?.fieldLabel),
		fieldError: cn(d.fieldError, overrides?.fieldError),
		statusPanel: cn(d.statusPanel, overrides?.statusPanel),
		statusTitle: cn(d.statusTitle, overrides?.statusTitle),
		statusMessage: cn(d.statusMessage, overrides?.statusMessage),
		statusMessageError: cn(
			d.statusMessageError,
			overrides?.statusMessageError,
		),
		statusActions: cn(d.statusActions, overrides?.statusActions),
		stepSection: cn(d.stepSection, overrides?.stepSection),
		sectionTitle: cn(d.sectionTitle, overrides?.sectionTitle),
		cartList: cn(d.cartList, overrides?.cartList),
		totals: cn(d.totals, overrides?.totals),
		totalsRow: cn(d.totalsRow, overrides?.totalsRow),
		totalsDivider: cn(d.totalsDivider, overrides?.totalsDivider),
		totalsTotalRow: cn(d.totalsTotalRow, overrides?.totalsTotalRow),
		form: cn(d.form, overrides?.form),
		formActions: cn(d.formActions, overrides?.formActions),
		submitError: cn(d.submitError, overrides?.submitError),
		paymentSurface: cn(d.paymentSurface, overrides?.paymentSurface),
		steps: cn(d.steps, overrides?.steps),
		stepBadge: cn(d.stepBadge, overrides?.stepBadge),
		stepBadgeActive: cn(d.stepBadgeActive, overrides?.stepBadgeActive),
		stepBadgeInactive: cn(
			d.stepBadgeInactive,
			overrides?.stepBadgeInactive,
		),
		stepLabel: cn(d.stepLabel, overrides?.stepLabel),
		stepLabelActive: cn(d.stepLabelActive, overrides?.stepLabelActive),
		stepLabelInactive: cn(
			d.stepLabelInactive,
			overrides?.stepLabelInactive,
		),
		stepDivider: cn(d.stepDivider, overrides?.stepDivider),
		stepDividerActive: cn(
			d.stepDividerActive,
			overrides?.stepDividerActive,
		),
		stepDividerInactive: cn(
			d.stepDividerInactive,
			overrides?.stepDividerInactive,
		),
		cartLine: cn(d.cartLine, overrides?.cartLine),
		cartLineName: cn(d.cartLineName, overrides?.cartLineName),
		cartLineSelection: cn(
			d.cartLineSelection,
			overrides?.cartLineSelection,
		),
		cartLinePrice: cn(d.cartLinePrice, overrides?.cartLinePrice),
		cartLineControls: cn(d.cartLineControls, overrides?.cartLineControls),
		cartLineQuantity: cn(d.cartLineQuantity, overrides?.cartLineQuantity),
		promoApplied: cn(d.promoApplied, overrides?.promoApplied),
		promoAppliedLabel: cn(
			d.promoAppliedLabel,
			overrides?.promoAppliedLabel,
		),
		promoRow: cn(d.promoRow, overrides?.promoRow),
		promoInput: cn(d.promoInput, overrides?.promoInput),
		promoError: cn(d.promoError, overrides?.promoError),
	};
}

type Slots = ReturnType<typeof mergeCheckoutFormItemClasses>;

/**
 * Full checkout flow: cart + customer details, then Stripe payment.
 * The order + payment intent are created on details submit (not on mount),
 * so the collected customer and any applied promo are baked into the charge.
 */
export function CheckoutForm({
	itemClasses,
	homeHref = "/",
	menuHref = "/menu",
	checkoutHref = "/checkout",
}: {
	itemClasses?: CheckoutFormItemClasses;
	homeHref?: string;
	menuHref?: string;
	checkoutHref?: string;
}) {
	const slots = mergeCheckoutFormItemClasses(itemClasses);
	const {
		clientSecret,
		stripe,
		elementOptions,
		isReady,
		isLoading,
		error,
		getReturnStatus,
	} = usePayment();
	const { isEmpty, resetCart } = useCart();
	const { currentLocation, needsLocationSelection } = useLocation({
		promptLocationSelection: true,
	});
	const { open } = useModal();

	const [returnStatus, setReturnStatus] = useState<ReturnType<
		typeof getReturnStatus
	> | null>(null);
	useEffect(() => {
		if (window.location.search.includes("redirect_status")) {
			const status = getReturnStatus(window.location.href);
			setReturnStatus(status);
			if (status.succeeded) resetCart();
		}
	}, []);

	if (returnStatus) {
		return (
			<Shell slots={slots}>
				{returnStatus.succeeded ? (
					<StatusPanel
						slots={slots}
						title="You're all set"
						message="Payment successful. Thank you!"
						action={
							<Link
								href={homeHref}
								className={cn(
									slots.primaryButton,
									"block w-full text-center",
								)}
							>
								Back home
							</Link>
						}
					/>
				) : (
					<StatusPanel
						slots={slots}
						title="Payment didn't go through"
						message={returnStatus.error}
						tone="error"
						action={
							<Link
								href={checkoutHref}
								className={cn(
									slots.primaryButton,
									"block w-full text-center",
								)}
							>
								Try again
							</Link>
						}
					/>
				)}
			</Shell>
		);
	}

	if (isEmpty && !isLoading && !clientSecret) {
		return (
			<Shell slots={slots}>
				<StatusPanel
					slots={slots}
					title="Your cart is empty"
					message="Add something from the menu to get started."
					action={
						<Link
							href={menuHref}
							className={cn(
								slots.primaryButton,
								"block w-full text-center",
							)}
						>
							Browse the menu
						</Link>
					}
				/>
			</Shell>
		);
	}

	if (error) {
		return (
			<Shell slots={slots}>
				<StatusPanel
					slots={slots}
					title="Something went wrong"
					message={error}
					tone="error"
					action={
						<Link
							href={menuHref}
							className={cn(
								slots.primaryButton,
								"block w-full text-center",
							)}
						>
							Back to menu
						</Link>
					}
				/>
			</Shell>
		);
	}

	if (needsLocationSelection) {
		return (
			<Shell slots={slots}>
				<StatusPanel
					slots={slots}
					title="Choose a location"
					message="Please choose a location to continue checkout."
					action={
						<button
							type="button"
							onClick={() => open("FIND_LOCATION_MODAL")}
							className={cn(slots.primaryButton, "w-full")}
						>
							Select a location
						</button>
					}
				/>
			</Shell>
		);
	}

	if (isReady && elementOptions) {
		return (
			<Shell slots={slots}>
				<Elements
					key={currentLocation?.stripe_account_id}
					stripe={stripe!}
					options={elementOptions}
				>
					<PaymentStep slots={slots} checkoutHref={checkoutHref} />
				</Elements>
			</Shell>
		);
	}

	return (
		<Shell slots={slots}>
			<DetailsStep slots={slots} />
		</Shell>
	);
}

function StatusPanel({
	title,
	message,
	action,
	tone = "default",
	slots,
}: {
	title: string;
	message?: string;
	action: ReactNode;
	tone?: "default" | "error";
	slots: Slots;
}) {
	return (
		<div className={cn(slots.statusPanel, slots.surface)}>
			<h2 className={slots.statusTitle}>{title}</h2>
			{message && (
				<p
					className={
						tone === "error"
							? slots.statusMessageError
							: slots.statusMessage
					}
				>
					{message}
				</p>
			)}
			<div className={slots.statusActions}>{action}</div>
		</div>
	);
}

function DetailsStep({ slots }: { slots: Slots }) {
	const {
		items,
		subtotal,
		discount,
		tax,
		serviceFee,
		total,
		removeItem,
		resetCart,
	} = useCart();
	const { customer, setCustomer } = useCustomer();
	const { startCheckout } = usePayment();
	const [submitError, setSubmitError] = useState<string | undefined>();

	const fieldContainerClass = slots.fieldContainer;
	const fieldStyleProps = {
		fieldClassName: slots.fieldInput,
		containerClassName: fieldContainerClass,
		fieldLabelClassName: slots.fieldLabel,
		fieldErrorClassName: slots.fieldError,
	};

	const handleSubmit = async (values: Record<string, unknown>) => {
		const filledCustomer: Customer = {
			first_name: values.firstName as string,
			last_name: values.lastName as string,
			phone: values.phone as string,
			email: values.email as string,
			allow_marketing: values.marketingConsent as boolean,
		};
		setCustomer(filledCustomer);

		try {
			await startCheckout();
		} catch (err) {
			setSubmitError(
				err instanceof Error ? err.message : "Could not start payment.",
			);
		}
	};

	return (
		<div className={slots.stepSection}>
			<Steps current={1} slots={slots} />

			<h2 className={slots.sectionTitle}>Your order</h2>
			<div className={slots.cartList}>
				{items.map((item, index) => (
					<CartLine
						key={`${item.item_id}-${index}`}
						item={item}
						index={index}
						onRemove={() => removeItem(index)}
						slots={slots}
					/>
				))}
			</div>

			<div className={cn(slots.totals, slots.surface)}>
				<div className={slots.totalsRow}>
					<span>Subtotal</span>
					<span>{money(subtotal)}</span>
				</div>
				{discount > 0 && (
					<div className={slots.totalsRow}>
						<span>Discount</span>
						<span>{money(-discount)}</span>
					</div>
				)}
				<div className={slots.totalsRow}>
					<span>Tax</span>
					<span>{money(tax)}</span>
				</div>

				{serviceFee > 0 && (
					<div className={slots.totalsRow}>
						<span>Service fee</span>
						<span>{serviceFee}</span>
					</div>
				)}
				<div className={slots.totalsDivider} />
				<div className={slots.totalsTotalRow}>
					<span>Total</span>
					<span>{money(total)}</span>
				</div>
			</div>

			<PromoCode slots={slots} />

			<h2 className={slots.sectionTitle}>Contact information</h2>

			<DynamicFormShell onSubmit={handleSubmit} className={slots.form}>
				<NameFields
					firstNameInitialValue={customer.first_name ?? ""}
					lastNameInitialValue={customer.last_name ?? ""}
					fieldClassName={slots.fieldInput}
					fieldLabelClassName={slots.fieldLabel}
					fieldErrorClassName={slots.fieldError}
					childClassName={cn(
						fieldContainerClass,
						"md:flex-1 md:min-w-0",
					)}
				/>
				<div className="flex flex-col w-full gap-1">
					<PhoneField
						initialValue={customer.phone ?? ""}
						showError={false}
						{...fieldStyleProps}
					/>
					<FieldError name="phone" className={slots.fieldError} />
				</div>
				<div className="flex flex-col w-full gap-1">
					<EmailField
						initialValue={customer.email ?? ""}
						showError={false}
						{...fieldStyleProps}
					/>
					<FieldError name="email" className={slots.fieldError} />
				</div>

				<CheckboxField
					fieldId="termsAccepted"
					required
					requiredText="You must agree to the terms of service to continue."
					fieldErrorClassName={slots.fieldError}
				>
					I have read and agree to the terms of service.
				</CheckboxField>
				<CheckboxField fieldId="marketingConsent" required={false}>
					I consent to receive promotions via text and email.
				</CheckboxField>

				{submitError && (
					<p className={slots.submitError}>{submitError}</p>
				)}

				<div className={slots.formActions}>
					<button
						type="button"
						onClick={resetCart}
						className={slots.secondaryButton}
					>
						Clear cart
					</button>
					<SubmitButton
						label="Continue to payment"
						loadingLabel="Setting up..."
						className={cn("flex-1", slots.primaryButton)}
					/>
				</div>
			</DynamicFormShell>
		</div>
	);
}

function PaymentStep({
	slots,
	checkoutHref,
}: {
	slots: Slots;
	checkoutHref: string;
}) {
	const stripe = useStripe();
	const elements = useElements();
	const {
		total,
		clientSecret,
		submitPayment,
		paymentElementOptions,
		getReturnUrl,
		resetCheckout,
	} = usePayment();
	const { customer } = useCustomer();
	const [submitError, setSubmitError] = useState<string | undefined>();

	const handleSubmit = async () => {
		if (!stripe || !elements || !clientSecret) return;

		const { error } = await elements.submit();
		if (error) {
			setSubmitError(error.message ?? "Please check your card details.");
			throw error;
		}

		const returnUrl = `${getReturnUrl()}${checkoutHref.startsWith("/") ? checkoutHref : `/${checkoutHref}`}`;
		const result = await submitPayment(
			stripe,
			elements,
			clientSecret,
			returnUrl,
			customer,
		);
		if (!result.success) setSubmitError(result.error);
	};

	return (
		<div className={slots.stepSection}>
			<Steps current={2} slots={slots} />

			<DynamicFormShell onSubmit={handleSubmit} className={slots.form}>
				<div className={cn(slots.paymentSurface, slots.surface)}>
					<PaymentElement options={paymentElementOptions} />
				</div>

				{submitError && (
					<p className={slots.submitError}>{submitError}</p>
				)}

				<div className={slots.formActions}>
					<button
						type="button"
						onClick={resetCheckout}
						className={slots.secondaryButton}
					>
						Back to order
					</button>
					<SubmitButton
						label={`Pay ${money(total ?? 0)}`}
						loadingLabel="Processing..."
						className={cn("flex-1", slots.primaryButton)}
					/>
				</div>
			</DynamicFormShell>
		</div>
	);
}

function Steps({ current, slots }: { current: 1 | 2; slots: Slots }) {
	const labels = ["Your details", "Payment"];
	return (
		<div className={slots.steps}>
			{labels.map((label, i) => {
				const n = i + 1;
				const active = n <= current;
				return (
					<div key={label} className="contents">
						<div className="flex items-center gap-2">
							<div
								className={cn(
									slots.stepBadge,
									active
										? slots.stepBadgeActive
										: slots.stepBadgeInactive,
								)}
							>
								{n}
							</div>
							<p
								className={cn(
									slots.stepLabel,
									active
										? slots.stepLabelActive
										: slots.stepLabelInactive,
								)}
							>
								{label}
							</p>
						</div>
						{i < labels.length - 1 && (
							<div
								className={cn(
									slots.stepDivider,
									current > n
										? slots.stepDividerActive
										: slots.stepDividerInactive,
								)}
							/>
						)}
					</div>
				);
			})}
		</div>
	);
}

function CartLine({
	item,
	index,
	onRemove,
	slots,
}: {
	item: OrderItem;
	index: number;
	onRemove: () => void;
	slots: Slots;
}) {
	const { open } = useModal();
	const { updateItem, getItemTotal } = useCart();

	// Read straight from the store item so edits (from the pencil modal) and
	// quantity changes stay reactive — no local hook state to drift out of sync.
	const setQuantity = (next: number) =>
		next < 1 ? onRemove() : updateItem({ ...item, quantity: next }, index);

	return (
		<div className={cn(slots.cartLine, slots.surface)}>
			<div className="flex flex-col gap-1 flex-1 min-w-0">
				<p className={slots.cartLineName}>{item.name}</p>
				{(() => {
					const added = (item.selections ?? [])
						.flatMap((rs) => rs.selections.map((s) => s.name));
					const removed = (item.components ?? [])
						.filter((c) => c.quantity_servings === 0)
						.map((c) => c.name);
					return (
						<>
							{added.length > 0 && (
								<p className={slots.cartLineSelection}>
									Add {added.join(", ")}
								</p>
							)}
							{removed.length > 0 && (
								<p className={slots.cartLineSelection}>
									Remove {removed.join(", ")}
								</p>
							)}
							{item.comments && (
								<p className={slots.cartLineSelection}>
									Comments: {item.comments}
								</p>
							)}
						</>
					);
				})()}
				<p className={slots.cartLinePrice}>{money(getItemTotal(item))}</p>
			</div>

			<div className={slots.cartLineControls}>
				<button
					type="button"
					aria-label="Edit item"
					className={slots.incrementButton}
					onClick={() =>
						open("EDIT_ITEM_MODAL", {
							baseItemId: item.base_item_id,
							seed: item,
							editIndex: index,
						})
					}
				>
					<Pencil className="w-5 h-5" />
				</button>
				<button
					type="button"
					className={slots.incrementButton}
					onClick={() => setQuantity(item.quantity - 1)}
				>
					<Minus className="w-5 h-5" />
				</button>
				<p className={slots.cartLineQuantity}>{item.quantity}</p>
				<button
					type="button"
					className={slots.incrementButton}
					onClick={() => setQuantity(item.quantity + 1)}
				>
					<Plus className="w-5 h-5" />
				</button>
			</div>
		</div>
	);
}

function PromoCode({ slots }: { slots: Slots }) {
	const { promoCode, appliedPromo, applyPromo, removePromo, error, loading } =
		usePromotions();
	const [draft, setDraft] = useState("");

	if (appliedPromo) {
		return (
			<div className={cn(slots.promoApplied, slots.surface)}>
				<span className={slots.promoAppliedLabel}>
					{appliedPromo.name} applied
				</span>
				{promoCode && (
					<button
						type="button"
						onClick={removePromo}
						className={slots.secondaryButton}
					>
						Remove
					</button>
				)}
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-2 w-full">
			<div className={slots.promoRow}>
				<input
					value={draft}
					onChange={(e) => setDraft(e.target.value)}
					placeholder="Promo code"
					className={slots.promoInput}
				/>
				<button
					type="button"
					disabled={loading || !draft.trim()}
					onClick={() => applyPromo(draft)}
					className={cn(slots.primaryButton, "shrink-0")}
				>
					{loading ? "Applying…" : "Apply"}
				</button>
			</div>
			{error && <p className={slots.promoError}>{error}</p>}
		</div>
	);
}

function Shell({
	children,
	slots,
}: {
	children: ReactNode;
	slots: Slots;
}) {
	return (
		<div className={slots.shell}>
			<div className={slots.shellInner}>
				<h1 className={slots.pageTitle}>Checkout</h1>
				{children}
			</div>
		</div>
	);
}
