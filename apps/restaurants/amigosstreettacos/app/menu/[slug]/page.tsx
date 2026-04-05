import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ItemCustomizationView, generateItemMetadata } from "@zorgo-website-core";
import {
	getBaseMenuSlugParamsByApiKey,
	getBaseMenuSlugRecordBySlug,
} from "@zorgo";

interface Props {
	params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
	return getBaseMenuSlugParamsByApiKey();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { slug } = await params;
	const item = await getBaseMenuSlugRecordBySlug(slug);
	if (!item) {
		return { title: "Item Not Found" };
	}

	return generateItemMetadata(item.baseItemId, "Amigos Street Tacos");
}

export default async function ItemPage({ params }: Props) {
	const { slug } = await params;
	const item = await getBaseMenuSlugRecordBySlug(slug);

	if (!item) {
		notFound();
	}

	return <ItemCustomizationView itemId={item.baseItemId} />;
}
