"use client";

import { use } from "react";
import {
	ItemCustomizationView,
	useGetCateringMenu,
	type MenuItem,
} from "@zorgo-website-core";
import { menuItemNameToSlug } from "@zorgo";
import { notFound } from "next/navigation";



export default function CateringItemPage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = use(params);
	const { items } = useGetCateringMenu();
	const item = items.find(
		(entry: MenuItem) => menuItemNameToSlug(entry.name) === slug,
	);

	if (items.length === 0) {
		return <main className="min-h-screen bg-stone-50" />;
	}

	if (!item) notFound();

	return (
		<ItemCustomizationView
			item={item}
		/>
	);
}
