"use client";

import {
	ItemCustomizationView,
	useGetCateringMenu,
	type MenuItem,
	type ItemCustomizationViewClassNames,
} from "@zorgo-website-core";
import { menuItemNameToSlug } from "@zorgo";
import { notFound } from "next/navigation";

const zestiaItemClassNames: ItemCustomizationViewClassNames = {
	page: "bg-stone-50 pb-36",
	notFoundOuter: "bg-stone-50",
	notFoundBtn:
		"rounded-full bg-zestia-red-500 px-8 py-3 font-black uppercase tracking-wide text-white transition hover:bg-zestia-red-600",
	photoBg: "relative h-[55vh] w-full overflow-hidden bg-zestia-red-500 md:h-[65vh]",
	imgBackBtn:
		"absolute left-6 top-6 z-10 rounded-full border border-white/40 bg-black/25 p-3 shadow-md backdrop-blur-sm transition hover:bg-black/40",
	imgBackSvg: "h-6 w-6 text-white",
	main: "mx-auto max-w-5xl px-6 py-10 md:px-10",
	backRow: "font-bold text-zestia-red-500 transition hover:text-zestia-red-600",
	backIconWrap: "mr-2 flex h-8 w-8 items-center justify-center rounded-full bg-zestia-red-50",
	h1: "text-4xl font-extrabold tracking-tight text-zestia-red-500 md:text-6xl",
	price: "mt-3 text-2xl font-extrabold text-stone-700",
	panel:
		"rounded-[2rem] border border-zestia-red-100 bg-white p-6 shadow-sm md:p-8",
	ruleHeader: "mb-6 flex flex-col items-start gap-2 md:flex-row md:items-center md:justify-between",
	ruleH3: "text-xl font-extrabold uppercase tracking-wide text-zestia-red-500",
	chip:
		"rounded-full border border-zestia-red-100 bg-zestia-red-50 px-4 py-1.5 text-xs font-black uppercase tracking-wide text-zestia-red-500",
	gridBtnOn:
		"scale-[1.02] border-2 border-zestia-red-500 bg-zestia-red-500 text-white shadow-lg",
	gridBtnOff:
		"border-2 border-stone-200 bg-white text-stone-700 hover:border-zestia-red-200 hover:shadow-sm",
	gridName: "mb-1 text-center text-sm font-bold leading-tight md:text-base",
	gridSubOn: "text-xs text-white/80",
	gridSubOff: "text-xs text-stone-500",
	valBox:
		"mb-6 flex items-center gap-2 rounded-2xl border border-zestia-red-100 bg-zestia-red-50 p-3 text-zestia-red-500",
	valText: "text-sm font-bold",
	ingH3: "mb-6 text-xl font-extrabold uppercase tracking-wide text-zestia-red-500",
	ingBtnOn:
		"rounded-full border-2 border-zestia-red-500 bg-zestia-red-50 px-4 py-2 text-sm font-bold text-zestia-red-500 shadow-sm",
	ingBtnOff:
		"rounded-full border-2 border-stone-200 bg-white px-4 py-2 text-sm font-bold text-stone-300 line-through decoration-2",
	labelInst: "ml-1 text-xs font-black uppercase tracking-wide text-stone-400",
	textarea:
		"h-32 w-full rounded-[1.5rem] border-2 border-stone-200 bg-stone-50 p-5 text-lg text-stone-800 shadow-inner transition placeholder:text-stone-300 focus:border-zestia-red-500 focus:ring-0",
	sticky:
		"fixed bottom-0 left-0 right-0 z-50 border-t border-zestia-red-100 bg-white/95 p-4 backdrop-blur-md md:p-6",
	stickyInner: "max-w-5xl items-center",
	addOn:
		"flex-1 rounded-full bg-zestia-red-500 py-4 text-lg font-black uppercase tracking-wide text-white shadow-xl transition hover:bg-zestia-red-600 active:scale-[0.99]",
	addOff:
		"flex-1 cursor-not-allowed rounded-full bg-stone-200 py-4 text-lg font-black uppercase tracking-wide text-stone-400",
	numWrap:
		"mx-auto flex h-full max-w-xs items-center overflow-hidden rounded-full border-2 border-zestia-red-100 bg-white",
	numBtn: "h-full flex-1 font-medium text-zestia-red-500 hover:bg-zestia-red-50",
	numVal: "flex h-full items-center px-4 text-center font-semibold text-stone-800",
	popRow:
		"flex items-center gap-3 rounded-2xl border border-zestia-red-100 bg-white px-5 py-4 text-sm text-stone-800 shadow-2xl",
	popIcon:
		"flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zestia-red-500",
	popMsg: "font-black uppercase tracking-tight",
};

export default function CateringItemPage({
	params,
}: {
	params: { slug: string }
}) {
	const { items } = useGetCateringMenu();
	const item = items.find(
		(entry: MenuItem) => menuItemNameToSlug(entry.name) === params.slug,
	);

	if (items.length === 0) {
		return <main className="min-h-screen bg-stone-50" />;
	}

	if (!item) notFound();

	return (
		<ItemCustomizationView
			item={item}
			fallbackHref="/catering"
			classNames={zestiaItemClassNames}
			imageClassName="object-contain object-center md:object-top [filter:drop-shadow(0_0_24px_rgba(255,255,255,0.5))]"
			addToCartLabel={(price, isValid) =>
				isValid
					? `Add to Order — $${(price / 100).toFixed(2)}`
					: "Complete Selection"
			}
		/>
	);
}
