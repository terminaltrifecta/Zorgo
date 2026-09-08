import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import type { Menu } from "@zorgo/universal/utils/menuUtils";
import { baseItemIdFromSlug, menuItemSlug } from "../../slugs";
import { itemImageLoader, menuImageUrl } from "../../images";
import { buildMenuItemJsonLd } from "../../seo";
import { ClientItemForm } from "../client/ItemForm/ClientItemForm";

// Single source of truth for resolving the item a slug points at — shared by
// every export here so the lookup never drifts. Returns undefined for an
// unknown slug; callers degrade gracefully (the page 404s downstream).
function itemFromSlug(menu: Menu, slug: string) {
	const baseItemId = baseItemIdFromSlug(slug);
	return menu.items.find((item) => item.base_item_id === baseItemId);
}

/** generateStaticParams for /menu/[slug] — every item in the prebuilt menu. */
export function menuItemStaticParams(menu: Menu) {
	return menu.items.map((item) => ({
		slug: menuItemSlug(item.name, item.base_item_id),
	}));
}

/**
 * generateMetadata for /menu/[slug]: per-item title/description/OG so each item
 * ranks on its own long-tail terms. title is just the item name; the root
 * layout's title template wraps it as `<name> | Brand`, and its metadataBase
 * resolves OG URLs, so nothing absolute is hardcoded here.
 */
export function menuItemMetadata(menu: Menu, slug: string): Metadata {
	const item = itemFromSlug(menu, slug);
	if (!item) return {};

	const description =
		item.description ?? `Order ${item.name} online for pickup or delivery.`;
	const photoSrc = menuImageUrl(item.images?.[0]);
	// OG/Twitter need a literal file, not the extension-less key the custom
	// loader expands at render time — metadataBase resolves this to absolute.
	const image = photoSrc ? itemImageLoader({ src: photoSrc, width: 1080 }) : undefined;

	return {
		title: item.name,
		description,
		openGraph: {
			title: item.name,
			description,
			// Next's typed OpenGraph union has no "product"; "website" is the
			// closest valid value for a standalone item page.
			type: "website",
			...(image ? { images: [image] } : {}),
		},
	};
}

/**
 * The whole /menu/[slug] body, owned by the package so a package bump updates
 * every scaffolded site. Server Component: the hero image and JSON-LD are
 * resolved from the prebuilt menu at build time and land in the static HTML,
 * while the interactive half sits behind ClientItemForm.
 */
export function ItemCustomizationView({
	menu,
	slug,
	children,
}: {
	menu: Menu;
	slug: string;
	/**
	 * The interactive half. Defaults to the package's form; pass a site's own
	 * client component to keep a custom customization UI and still get the
	 * server-rendered hero image, JSON-LD, and metadata from here.
	 */
	children?: ReactNode;
}) {
	const item = itemFromSlug(menu, slug);
	const heroImageUrl = menuImageUrl(item?.images?.[0]);

	return (
		<div className="p-8 md:p-16 max-w-4xl mx-auto flex flex-col gap-8">
			{item && (
				<script
					type="application/ld+json"
					dangerouslySetInnerHTML={{
						__html: JSON.stringify(buildMenuItemJsonLd(item)),
					}}
				/>
			)}
			{heroImageUrl && (
				<Image
					src={heroImageUrl}
					alt={item!.name}
					width={1080}
					height={608}
					priority
					// Full width up to the container's max-w-4xl (56rem/896px); the
					// loader snaps that to the 1080 rung and narrower screens to 640/384.
					sizes="(min-width: 896px) 896px, 100vw"
					className="w-full aspect-video object-cover rounded-2xl bg-background-recessed"
				/>
			)}
			{children ?? (
				<ClientItemForm baseItemId={baseItemIdFromSlug(slug)} />
			)}
		</div>
	);
}
