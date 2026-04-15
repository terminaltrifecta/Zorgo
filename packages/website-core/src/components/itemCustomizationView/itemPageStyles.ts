/** Portable hex/RGB classes so shared core works without site-specific Tailwind tokens. */
export function getItemPageStyles(isDark: boolean) {
	if (isDark) {
		return {
			page: "min-h-screen bg-[#1d1d1e] pb-32 font-[family-name:var(--font-body),cursive] text-[#f7ead7]",
			display: "font-[family-name:var(--font-display),fantasy]",
			notFoundOuter:
				"min-h-[60vh] flex items-center justify-center bg-[#1d1d1e] px-4 font-[family-name:var(--font-body),cursive] text-[#f7ead7]",
			notFoundInner: "text-left max-w-md",
			notFoundIconWrap:
				"mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[#2a2826] border border-[#d8c2a5]/25",
			notFoundIconSvg: "h-10 w-10 text-[#f7ead7]/45",
			notFoundH2:
				"mb-2 font-[family-name:var(--font-display),fantasy] text-2xl font-normal text-[#e8634d]",
			notFoundP: "mb-8 text-sm leading-relaxed text-[#f7ead7]/75",
			notFoundBtn:
				"rounded-2xl bg-[#e8634d] px-8 py-3 text-sm font-semibold text-white transition hover:bg-[#dc2d18]",
			photoBg: "relative h-64 w-full overflow-hidden bg-[#2a2826] md:h-96",
			imgBackBtn:
				"absolute left-4 top-4 z-10 rounded-full border border-[#d8c2a5]/30 bg-[#1d1d1e]/75 p-2 shadow-md backdrop-blur-sm transition hover:bg-[#1d1d1e]/95",
			imgBackSvg: "h-6 w-6 text-[#f7ead7]",
			main: "mx-auto max-w-4xl px-4 py-8 text-left",
			backRow:
				"group mb-6 flex items-center text-left text-sm font-semibold text-[#f7ead7]/80 transition hover:text-[#f7ead7]",
			backIconWrap:
				"mr-2 flex h-8 w-8 items-center justify-center rounded-full border border-[#d8c2a5]/25 bg-[#2a2826] transition group-hover:bg-[#33312f]",
			backSvgSmall: "h-5 w-5 text-[#f7ead7]",
			h1: "font-[family-name:var(--font-display),fantasy] text-3xl font-normal tracking-tight text-[#e8634d] md:text-4xl",
			titleBlock: "mb-8 space-y-4 text-left",
			price: "text-xl font-semibold text-[#f7ead7]/85",
			panel:
				"rounded-2xl border border-[#d8c2a5]/20 bg-[#262524] p-6 shadow-md md:p-8",
			ruleHeader: "mb-6 flex flex-col items-start gap-2 text-left",
			ruleH3:
				"font-[family-name:var(--font-display),fantasy] text-lg font-normal text-[#f7ead7] md:text-xl",
			chip:
				"inline-flex rounded-full border border-[#d8c2a5]/30 bg-[#1d1d1e] px-3 py-1 text-xs font-medium uppercase tracking-wide text-[#f7ead7]/75",
			/* Flat tiles: cream text on charcoal; selected = Frontera red frame + subtle lift */
			gridBtnOn:
				"rounded-xl border-2 border-[#e8634d] bg-[#262524] text-[#f7ead7] shadow-none",
			gridBtnOff:
				"rounded-xl border-2 border-[#d8c2a5]/25 bg-[#1d1d1e] text-[#f7ead7] hover:border-[#3de46a]/45",
			gridName: "text-center text-sm font-semibold capitalize leading-tight md:text-base",
			gridSubOn: "text-xs font-medium text-[#f09080]",
			gridSubOff: "text-xs font-medium text-[#f7ead7]/55",
			valBox:
				"mb-6 flex items-start gap-2 rounded-xl border border-[#e8634d]/35 bg-[#2a1f1c] p-3 text-[#fca5a5]",
			valText: "text-sm font-semibold",
			ingH3:
				"mb-6 font-[family-name:var(--font-display),fantasy] text-lg font-normal text-[#f7ead7] md:text-xl",
			ingBtnOn:
				"rounded-xl border-2 border-[#3de46a] bg-[#1a261c] px-4 py-2 text-sm font-semibold text-[#d4fbe0] shadow-none",
			ingBtnOff:
				"rounded-xl border-2 border-[#d8c2a5]/20 bg-[#1d1d1e] px-4 py-2 text-sm font-semibold text-[#f7ead7]/45 line-through decoration-2 decoration-[#f7ead7]/30",
			labelInst:
				"ml-0 text-xs font-semibold uppercase tracking-wide text-[#f7ead7]/55",
			textarea:
				"h-32 w-full rounded-2xl border-2 border-[#d8c2a5]/25 bg-[#1d1d1e] p-5 text-base text-[#f7ead7] placeholder:text-[#f7ead7]/35 shadow-inner transition focus:border-[#e8634d] focus:ring-0",
			sticky:
				"fixed bottom-0 left-0 right-0 z-50 border-t border-[#d8c2a5]/20 bg-[#1d1d1e]/95 p-4 backdrop-blur-md md:p-6",
			addOn:
				"flex-1 rounded-2xl bg-[#e8634d] py-4 text-lg font-semibold text-white shadow-xl transition hover:bg-[#dc2d18] active:scale-[0.99]",
			addOff:
				"flex-1 cursor-not-allowed rounded-2xl bg-[#2a2826] py-4 text-lg font-semibold text-[#f7ead7]/35",
			numWrap:
				"flex h-full max-w-xs items-center overflow-hidden rounded-full border-2 border-[#d8c2a5]/30 bg-[#262524]",
			numBtn:
				"h-full flex-1 font-semibold text-[#f7ead7] transition hover:bg-[#33312f]",
			numVal:
				"flex h-full items-center px-4 text-center font-semibold text-[#f7ead7]",
			popRow:
				"flex items-center gap-3 rounded-2xl border border-[#d8c2a5]/20 bg-[#2a2826] px-5 py-4 text-sm text-[#f7ead7] shadow-2xl",
			popIcon:
				"flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e8634d]",
			popMsg: "font-semibold tracking-tight",
		};
	}

	return {
		page: "min-h-screen bg-white pb-32",
		display: "",
		notFoundOuter: "min-h-[60vh] flex items-center justify-center bg-white px-4",
		notFoundInner: "text-center",
		notFoundIconWrap:
			"mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-gray-100",
		notFoundIconSvg: "h-10 w-10 text-gray-400",
		notFoundH2: "mb-2 text-2xl font-black text-gray-900",
		notFoundP: "mx-auto mb-8 max-w-xs text-gray-500",
		notFoundBtn:
			"rounded-2xl bg-gray-900 px-8 py-3 font-bold uppercase tracking-widest text-white shadow-lg transition hover:bg-black active:scale-95",
		photoBg: "relative h-64 w-full overflow-hidden bg-gray-100 md:h-96",
		imgBackBtn:
			"absolute left-4 top-4 z-10 rounded-full bg-white/80 p-2 shadow-md backdrop-blur-sm transition hover:bg-white",
		imgBackSvg: "h-6 w-6 text-gray-800",
		main: "mx-auto max-w-4xl px-4 py-8",
		backRow:
			"group mb-6 flex items-center font-bold text-gray-500 transition hover:text-gray-900",
		backIconWrap:
			"mr-2 flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 transition group-hover:bg-gray-200",
		backSvgSmall: "h-5 w-5",
		h1: "text-4xl font-black tracking-tight text-gray-900",
		titleBlock: "mb-8 text-left",
		price: "mt-2 text-2xl font-bold text-gray-500",
		panel: "rounded-3xl border border-gray-100 bg-gray-50 p-6 shadow-sm md:p-8",
		ruleHeader: "mb-6 flex items-center justify-between",
		ruleH3: "text-xl font-black uppercase tracking-tight text-gray-800",
		chip: "rounded-full border border-gray-200 bg-white px-4 py-1.5 text-xs font-black uppercase tracking-widest text-gray-400",
		gridBtnOn:
			"rounded-xl border-2 border-gray-900 bg-gray-900 text-white shadow-none",
		gridBtnOff:
			"rounded-xl border-2 border-gray-200 bg-white text-gray-800 hover:border-gray-400 shadow-none",
		gridName: "mb-1 text-center text-sm font-bold capitalize leading-tight md:text-base",
		gridSubOn: "text-xs font-medium text-gray-300",
		gridSubOff: "text-xs font-medium text-gray-500",
		valBox:
			"mb-6 flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 p-3 text-red-500",
		valText: "text-sm font-bold",
		ingH3: "mb-6 text-xl font-black uppercase tracking-tight text-gray-800",
		ingBtnOn:
			"rounded-xl border-2 border-green-700 bg-green-50 px-4 py-2 text-sm font-semibold text-green-800 shadow-none",
		ingBtnOff:
			"rounded-xl border-2 border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-400 line-through decoration-2",
		labelInst:
			"ml-1 text-xs font-black uppercase tracking-widest text-gray-400",
		textarea:
			"h-32 w-full rounded-2xl border-2 border-gray-200 bg-gray-50/50 p-5 text-lg text-gray-800 shadow-inner transition placeholder:text-gray-300 focus:border-gray-900 focus:ring-0",
		sticky:
			"fixed bottom-0 left-0 right-0 z-50 border-t border-gray-100 bg-white/80 p-4 backdrop-blur-md md:p-6",
		addOn:
			"flex-1 rounded-2xl bg-gray-900 py-4 text-xl font-black uppercase tracking-widest text-white shadow-2xl transition hover:bg-black active:scale-[0.98] shadow-gray-200",
		addOff:
			"flex-1 cursor-not-allowed rounded-2xl bg-gray-200 py-4 text-xl font-black uppercase tracking-widest text-gray-400 shadow-none",
		numWrap:
			"mx-auto flex h-full max-w-xs items-center overflow-hidden rounded-full border-2 border-gray-200",
		numBtn: "h-full flex-1 font-medium text-gray-600 hover:bg-gray-100",
		numVal:
			"flex h-full items-center px-4 text-center font-semibold text-gray-800",
		popRow:
			"flex items-center gap-3 rounded-2xl border border-gray-800 bg-gray-900 px-5 py-4 text-sm text-white shadow-2xl",
		popIcon:
			"flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-500",
		popMsg: "font-black uppercase tracking-tight",
	};
}

export type ItemPageStyles = ReturnType<typeof getItemPageStyles>;
