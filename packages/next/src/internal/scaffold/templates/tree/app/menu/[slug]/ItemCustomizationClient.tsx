"use client";
import { useRouter } from "next/navigation";
import { ItemCustomizationForm } from "@zorgo/next/components";

export default function ItemCustomizationClient({
    baseItemId,
}: {
    baseItemId: number;
}) {
    const router = useRouter();

    return (
        <ItemCustomizationForm
            baseItemId={baseItemId}
            onSubmitSuccess={() => router.push("/checkout")}
        />
    );
}
