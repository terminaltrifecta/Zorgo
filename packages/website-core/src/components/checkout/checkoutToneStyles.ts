/** Shared checkout / cart styling: light matches legacy slate UI; dark uses portable hex + Kalam. */
export type CheckoutTone = "light" | "dark";

export interface CheckoutToneStyles {
	page: string;
	headerH1: string;
	headerP: string;
	emptyWrap: string;
	emptyP: string;
	emptyLink: string;
	cartSectionTitle: string;
	/** Inline link under cart line items (e.g. “Add more items”) */
	cartAddMoreLink: string;
	checkoutPanel: string;
	checkoutInner: string;
	contactH3: string;
	locationNotice: string;
	locationAccent: string;
	btnDisabled: string;
	btnCheckoutOn: string;
	btnCheckoutOff: string;
	formErrors: string;
	/** Swipe-to-delete / reveal layer behind the cart line card */
	itemCardRevealBg: string;
	itemCard: string;
	itemName: string;
	itemPrice: string;
	stepperWrap: string;
	stepperBtnLeft: string;
	stepperBtnRight: string;
	stepperMid: string;
	removeBtn: string;
	selectionBox: string;
	selectionRuleLabel: string;
	selectionRow: string;
	selectionUpcharge: string;
	removedBox: string;
	removedLabel: string;
	removedRow: string;
	removedRestore: string;
	commentsBox: string;
	commentsLabel: string;
	orderSummaryH3: string;
	orderRow: string;
	orderDiscountRow: string;
	orderAmberNote: string;
	orderTotalRow: string;
	customerSectionTitle: string;
	inputOk: string;
	inputError: string;
	legalLabel: string;
	legalCheckbox: string;
	timeLabel: string;
	timeButton: string;
	timeOptions: string;
	timeOption: string;
	promoLabel: string;
	promoAppliedBox: string;
	promoAppliedTitle: string;
	promoAppliedSub: string;
	promoRemoveBtn: string;
	promoInput: string;
	promoApplyBtn: string;
	tipsTitle: string;
	tipsClear: string;
	tipsHelp: string;
	tipBtnOn: string;
	tipBtnOff: string;
	tipCustomInput: string;
	paymentShell: string;
	paymentMessage: string;
	paymentMessageError: string;
	paymentGrid: string;
	paymentForm: string;
	paymentFormTitle: string;
	paymentFormHint: string;
	paymentSubmitOn: string;
	paymentSubmitOff: string;
	paymentErrorLine: string;
}

export function getCheckoutToneStyles(isDark: boolean): CheckoutToneStyles {
	if (isDark) {
		const body =
			"font-[family-name:var(--font-body),cursive] text-[#f7ead7]";
		return {
			page: `mx-auto w-full max-w-4xl space-y-8 p-4 ${body}`,
			headerH1: "text-3xl font-bold text-[#f7ead7]",
			headerP: "text-base text-[#f7ead7]/75",
			emptyWrap:
				"rounded-xl border border-dashed border-[#d8c2a5]/30 bg-[#262524] px-6 py-10 text-center",
			emptyP: "mb-4 text-[#f7ead7]/75",
			emptyLink:
				"inline-flex font-semibold text-[#e8634d] underline underline-offset-2 hover:text-[#fca5a5]",
			cartSectionTitle: "text-sm font-semibold tracking-tight text-[#f7ead7]",
			cartAddMoreLink:
				"mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#e8634d] underline-offset-2 hover:text-[#f09080]",
			checkoutPanel:
				"divide-y divide-[#d8c2a5]/15 overflow-hidden rounded-xl border border-[#d8c2a5]/20 bg-[#262524] shadow-md",
			checkoutInner: "p-4 sm:p-5",
			contactH3: "mb-4 text-sm font-semibold text-[#f7ead7]",
			locationNotice: "text-sm text-[#f7ead7]/85",
			locationAccent: "font-bold text-[#e8634d]",
			btnDisabled:
				"h-14 w-full cursor-not-allowed rounded-xl bg-[#3a3a3c] font-semibold text-[#f7ead7]/45",
			btnCheckoutOn:
				"h-14 w-full rounded-xl bg-[#e8634d] font-semibold text-white transition-colors hover:bg-[#dc2d18]",
			btnCheckoutOff:
				"h-14 w-full cursor-not-allowed rounded-xl bg-[#3a3a3c] font-semibold text-[#f7ead7]/45",
			formErrors: "space-y-1 px-2 text-sm text-[#fca5a5]",
			itemCardRevealBg: "bg-[#dc2d18]",
			itemCard:
				"space-y-3 rounded-xl border border-[#d8c2a5]/20 bg-[#1d1d1e] px-4 py-4 shadow-sm",
			itemName: "text-lg font-semibold leading-snug text-[#f7ead7]",
			itemPrice: "font-medium tabular-nums text-[#f7ead7]/85",
			stepperWrap:
				"flex h-14 w-full max-w-[theme(spacing.96)] items-center rounded-full border-2 border-[#d8c2a5]/30",
			stepperBtnLeft:
				"h-full flex-1 rounded-l-full bg-[#262524] px-4 py-2 text-[#e8634d] hover:text-[#f7ead7]",
			stepperBtnRight:
				"h-full flex-1 rounded-r-full bg-[#262524] px-4 py-2 text-[#e8634d] hover:text-[#f7ead7]",
			stepperMid:
				"flex w-12 shrink-0 items-center justify-center bg-[#262524] py-2 text-center text-md font-bold text-[#f7ead7]",
			removeBtn:
				"rounded-lg p-2 text-[#f7ead7]/60 hover:bg-[#333] hover:text-[#f7ead7]",
			selectionBox:
				"space-y-2.5 rounded-lg border border-[#d8c2a5]/15 bg-[#262524] px-3 py-2.5",
			selectionRuleLabel:
				"text-xs font-semibold uppercase tracking-wide text-[#f7ead7]/55",
			selectionRow: "flex flex-wrap items-baseline gap-x-2 text-sm text-[#f7ead7]/90",
			selectionUpcharge: "tabular-nums text-xs text-[#f7ead7]/55",
			removedBox:
				"space-y-1.5 rounded-lg border border-dashed border-[#d8c2a5]/25 bg-[#1d1d1e] px-3 py-2",
			removedLabel: "text-xs font-semibold uppercase tracking-wide text-[#f7ead7]/45",
			removedRow: "text-sm text-[#f7ead7]/65",
			removedRestore:
				"shrink-0 rounded-md p-1.5 text-[#f7ead7]/55 hover:bg-[#262524] hover:text-[#f7ead7]",
			commentsBox:
				"border-t border-[#d8c2a5]/15 pt-3 text-sm italic leading-snug text-[#f7ead7]/75",
			commentsLabel: "not-italic font-medium text-[#f7ead7]",
			orderSummaryH3: "pb-2 text-sm font-semibold text-[#f7ead7]",
			orderRow: "flex justify-between text-sm text-[#f7ead7]/70",
			orderDiscountRow:
				"flex justify-between border-b border-[#e8634d]/30 py-1 text-sm font-semibold text-[#fca5a5]",
			orderAmberNote: "flex justify-between py-1 text-xs text-[#fcd34d]/90",
			orderTotalRow:
				"mt-2 flex justify-between border-t border-[#d8c2a5]/20 pt-2 text-lg font-bold text-[#f7ead7]",
			customerSectionTitle: "text-lg font-semibold text-[#f7ead7]",
			inputOk:
				"w-full rounded-xl border border-[#d8c2a5]/25 bg-[#1d1d1e] p-3 normal-case text-[#f7ead7] outline-none placeholder:text-[#f7ead7]/35 focus:ring-2 focus:ring-[#e8634d]/50",
			inputError:
				"w-full rounded-xl border border-red-500 bg-[#3a2420] p-3 normal-case text-[#f7ead7] outline-none focus:ring-2 focus:ring-red-400/50",
			legalLabel: "pt-0.5 text-sm leading-snug text-[#f7ead7]/80",
			legalCheckbox:
				"mt-0.5 h-6 w-6 shrink-0 rounded border-[#d8c2a5]/40 text-[#e8634d] focus:ring-[#e8634d]",
			timeLabel: "mb-1 text-sm text-[#f7ead7]/65",
			timeButton:
				"flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#d8c2a5]/25 bg-[#1d1d1e] p-3 text-left text-[#f7ead7] focus:outline-none focus:ring-2 focus:ring-[#e8634d]/40",
			timeOptions:
				"z-10 mt-2 overflow-hidden rounded-xl border border-[#d8c2a5]/25 bg-[#262524] shadow-lg lg:w-48",
			timeOption:
				"cursor-pointer p-3 outline-none hover:bg-[#333] data-[focus]:bg-[#333] data-[selected]:bg-[#3a3a3c]",
			promoLabel: "mb-1 text-sm text-[#f7ead7]/65",
			promoAppliedBox:
				"flex min-h-[4rem] items-center justify-between rounded-xl border border-[#e8634d]/35 bg-[#3a2420] p-3",
			promoAppliedTitle: "font-semibold text-[#f7ead7]",
			promoAppliedSub: "text-xs text-[#f7ead7]/70",
			promoRemoveBtn:
				"h-8 rounded-lg border border-[#fca5a5]/40 px-3 text-xs font-medium text-[#fca5a5] hover:bg-[#3a2420]",
			promoInput:
				"flex-grow rounded-xl border border-[#d8c2a5]/25 bg-[#1d1d1e] p-3 text-sm normal-case text-[#f7ead7] outline-none focus:ring-2 focus:ring-[#e8634d]/40",
			promoApplyBtn:
				"flex shrink-0 items-center justify-center self-stretch rounded-xl bg-[#e8634d] px-4 font-medium text-white hover:bg-[#dc2d18] disabled:cursor-not-allowed disabled:opacity-50",
			tipsTitle: "text-lg font-bold text-[#f7ead7]",
			tipsClear:
				"text-sm font-medium text-[#f7ead7]/70 underline underline-offset-2 hover:text-[#f7ead7]",
			tipsHelp: "text-sm text-[#f7ead7]/70",
			tipBtnOn: "flex items-center justify-between rounded-xl bg-[#e8634d] px-6 py-2 text-white",
			tipBtnOff:
				"flex items-center justify-between rounded-xl border-2 border-[#d8c2a5]/25 bg-[#1d1d1e] px-6 py-2 text-[#f7ead7] hover:border-[#d8c2a5]/45",
			tipCustomInput:
				"w-16 bg-transparent text-center text-sm text-[#f7ead7] outline-none",
			paymentShell: `flex min-h-screen w-full justify-center bg-[#1d1d1e] p-4 ${body}`,
			paymentMessage: `w-full min-h-24 h-[25dvh] text-2xl flex justify-center items-center ${body}`,
			paymentMessageError:
				"w-full min-h-24 h-[25dvh] text-2xl flex justify-center items-center text-[#fca5a5]",
			paymentGrid: "w-full max-w-6xl space-y-4 lg:grid lg:grid-cols-2 lg:gap-6 lg:space-y-0",
			paymentForm:
				"grid h-fit space-y-4 rounded-2xl border border-[#d8c2a5]/20 bg-[#262524] p-4",
			paymentFormTitle:
				"text-center text-3xl font-bold tracking-wide text-[#f7ead7]",
			paymentFormHint: "text-lg text-[#f7ead7]/75",
			paymentSubmitOn:
				"flex w-full items-center justify-center rounded-2xl bg-[#e8634d] py-4 text-center text-[1.3rem] font-semibold text-white transition duration-200 hover:bg-[#dc2d18] disabled:cursor-not-allowed disabled:opacity-50",
			paymentSubmitOff:
				"flex w-full cursor-not-allowed items-center justify-center rounded-2xl bg-[#3a3a3c] py-4 text-center text-[1.3rem] font-semibold text-[#f7ead7]/45",
			paymentErrorLine: "text-sm text-[#fca5a5]",
		};
	}

	return {
		page: "mx-auto max-w-4xl space-y-8 bg-none p-4",
		headerH1: "text-3xl font-bold text-slate-900",
		headerP: "text-base text-slate-600",
		emptyWrap:
			"rounded-xl border border-dashed border-slate-200 bg-slate-50/80 px-6 py-10 text-center",
		emptyP: "text-slate-600 mb-4",
		emptyLink:
			"inline-flex font-semibold text-red-600 underline underline-offset-2 hover:text-red-700",
		cartSectionTitle: "text-sm font-semibold text-slate-900 tracking-tight",
		cartAddMoreLink:
			"mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-red-600 hover:text-red-700",
		checkoutPanel:
			"rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden divide-y divide-slate-200",
		checkoutInner: "p-4 sm:p-5",
		contactH3: "text-sm font-semibold text-slate-900 mb-4",
		locationNotice: "text-slate-700",
		locationAccent: "font-bold text-red-600",
		btnDisabled:
			"h-14 w-full rounded-xl bg-slate-300 text-slate-500 font-semibold cursor-not-allowed",
		btnCheckoutOn: "h-14 w-full rounded-xl font-semibold transition-colors bg-red-600 text-white hover:bg-red-700",
		btnCheckoutOff:
			"h-14 w-full rounded-xl font-semibold transition-colors bg-slate-200 text-slate-500 cursor-not-allowed",
		formErrors: "text-red-500 text-sm space-y-1 px-2",
		itemCardRevealBg: "bg-red-500",
		itemCard: "bg-white border border-slate-200 rounded-xl px-4 py-4 space-y-3 shadow-sm",
		itemName: "text-lg font-semibold text-slate-900 leading-snug",
		itemPrice: "text-slate-700 tabular-nums font-medium",
		stepperWrap:
			"flex items-center border-2 border-slate-200 rounded-full w-full max-w-[theme(spacing.96)] h-14",
		stepperBtnLeft:
			"bg-white text-red-600 hover:text-black px-4 py-2 rounded-l-full h-full flex-1",
		stepperBtnRight:
			"bg-white text-red-600 hover:text-black px-4 py-2 rounded-r-full h-full flex-1",
		stepperMid:
			"text-center text-md font-bold bg-white text-black py-2 w-12 flex items-center justify-center shrink-0",
		removeBtn:
			"p-2 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-slate-900",
		selectionBox: "rounded-lg bg-slate-50/90 border border-slate-100 px-3 py-2.5 space-y-2.5",
		selectionRuleLabel: "text-xs font-semibold uppercase tracking-wide text-slate-500",
		selectionRow: "flex flex-wrap items-baseline gap-x-2 text-sm text-slate-700",
		selectionUpcharge: "text-slate-500 tabular-nums text-xs",
		removedBox:
			"rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-3 py-2 space-y-1.5",
		removedLabel: "text-xs font-semibold uppercase tracking-wide text-slate-400",
		removedRow: "text-sm text-slate-500",
		removedRestore:
			"p-1.5 shrink-0 rounded-md hover:bg-white text-slate-500 hover:text-slate-800",
		commentsBox:
			"border-t border-slate-100 pt-3 text-sm text-slate-600 italic leading-snug",
		commentsLabel: "not-italic font-medium text-slate-700",
		orderSummaryH3: "text-sm font-semibold text-slate-900 pb-2",
		orderRow: "text-sm text-slate-500 flex justify-between",
		orderDiscountRow:
			"text-sm font-semibold text-green-600 flex justify-between py-1 border-b border-green-200",
		orderAmberNote: "text-xs text-amber-600 flex justify-between py-1",
		orderTotalRow: "text-lg font-bold flex justify-between mt-2 pt-2 border-t border-slate-200",
		customerSectionTitle: "text-lg font-semibold text-slate-800",
		inputOk:
			"w-full p-3 rounded-xl border normal-case outline-none focus:ring-2 focus:ring-slate-400 border-slate-300",
		inputError:
			"w-full p-3 rounded-xl border normal-case outline-none focus:ring-2 focus:ring-slate-400 border-red-500 bg-red-50",
		legalLabel: "text-sm text-slate-600 leading-snug pt-0.5",
		legalCheckbox: "mt-0.5 h-6 w-6 shrink-0 rounded border-slate-300 text-red-600 focus:ring-red-500",
		timeLabel: "text-sm text-slate-500 mb-1",
		timeButton:
			"flex justify-between items-center w-full cursor-pointer bg-white p-3 rounded-xl border border-slate-300 text-left focus:outline-none focus:ring-2 focus:ring-slate-400",
		timeOptions:
			"mt-2 lg:w-48 bg-white border border-slate-300 rounded-xl shadow-lg z-10 overflow-hidden",
		timeOption:
			"cursor-pointer p-3 hover:bg-slate-100 data-[focus]:bg-slate-100 data-[selected]:bg-slate-200 outline-none",
		promoLabel: "text-sm text-slate-500 mb-1",
		promoAppliedBox:
			"flex items-center justify-between bg-green-50 border border-green-200 rounded-xl p-3 min-h-[4rem]",
		promoAppliedTitle: "font-semibold text-green-700",
		promoAppliedSub: "text-xs text-green-600",
		promoRemoveBtn:
			"h-8 px-3 text-xs font-medium text-red-600 border border-red-200 rounded-lg hover:bg-red-50",
		promoInput:
			"normal-case flex-grow p-3 bg-white rounded-xl border border-slate-300 outline-none text-sm focus:ring-2 focus:ring-slate-400",
		promoApplyBtn:
			"flex shrink-0 items-center justify-center self-stretch px-4 rounded-xl bg-slate-900 text-white font-medium hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed",
		tipsTitle: "text-lg font-bold text-gray-800",
		tipsClear:
			"text-sm font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900",
		tipsHelp: "text-sm text-gray-600",
		tipBtnOn: "flex items-center justify-between rounded-xl px-6 py-2 bg-gray-900 text-white",
		tipBtnOff:
			"flex items-center justify-between rounded-xl px-6 py-2 border-2 border-gray-200 bg-gray-100 text-gray-700 hover:border-gray-300",
		tipCustomInput: "w-16 bg-transparent text-center text-sm outline-none",
		paymentShell: "flex justify-center bg-white min-h-[70dvh] p-4",
		paymentMessage: "w-full min-h-24 h-[25dvh] text-2xl flex justify-center items-center",
		paymentMessageError:
			"w-full min-h-24 h-[25dvh] text-2xl flex justify-center items-center text-red-500",
		paymentGrid: "w-full max-w-6xl space-y-4 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-6",
		paymentForm:
			"grid h-fit space-y-4 p-4 rounded-2xl bg-white border border-gray-200",
		paymentFormTitle: "text-3xl text-center font-bold tracking-wide text-gray-900",
		paymentFormHint: "text-lg text-gray-600",
		paymentSubmitOn:
			"w-full text-white text-[1.3rem] font-semibold text-center flex items-center justify-center rounded-2xl py-4 transition duration-200 bg-black hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed",
		paymentSubmitOff:
			"w-full text-[1.3rem] font-semibold text-center flex items-center justify-center rounded-2xl py-4 transition duration-200 bg-gray-200 text-gray-400 cursor-not-allowed",
		paymentErrorLine: "text-red-500 text-sm",
	};
}

/** Applies optional per-site overrides on top of light/dark defaults. */
export function mergeCheckoutToneStyles(
	isDark: boolean,
	overrides?: Partial<CheckoutToneStyles>,
): CheckoutToneStyles {
	const base = getCheckoutToneStyles(isDark);
	if (!overrides) return base;
	return { ...base, ...overrides };
}
