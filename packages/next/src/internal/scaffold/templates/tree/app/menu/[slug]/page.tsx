import type { Metadata } from "next";
import {
    ItemCustomizationView as ServerItemForm,
    menuItemMetadata,
    menuItemStaticParams,
} from "@zorgo/next/item-page";
import { baseItemIdFromSlug } from "@zorgo/next/slugs";
import { menu } from "../../../lib/generated/menu";
import { ClientItemForm } from "../../components/ClientItemForm";

// The server half (hero image, JSON-LD), its metadata, and its static params all
// live in @zorgo/next/item-page so a package bump updates every site at once.
// The interactive half is this site's app/components/ClientItemForm.tsx — edit
// that file to customize the form, not this one.

// menu items are known at build time from the prebuilt menu — pre-render
// every item page instead of rendering on-demand.
export function generateStaticParams() {
    return menuItemStaticParams(menu);
}

// only slugs present in the prebuilt menu are valid routes; anything else 404s
// instead of falling through to an on-demand render.
export const dynamicParams = false;

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    return menuItemMetadata(menu, slug);
}

export default async function ItemPage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const { slug } = await params;
    return (
        <ServerItemForm menu={menu} slug={slug}>
            <ClientItemForm baseItemId={baseItemIdFromSlug(slug)} />
        </ServerItemForm>
    );
}
