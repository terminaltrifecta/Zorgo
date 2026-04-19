import React from "react";
import type { Metadata } from "next";
import { ItemCustomizationView, generateItemMetadata } from "@zorgo-website-core";

interface Props {
    params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { id } = await params;
    return generateItemMetadata(id, "Frontera Grill");
}

export default async function ItemPage({ params }: Props) {
    const { id } = await params;
    
    return (
        <ItemCustomizationView itemId={id} tone="dark" />
    );
}
