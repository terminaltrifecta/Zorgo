"use client";
import { useParams, useRouter } from "next/navigation";
import { ItemCustomizationForm } from "@zorgo/next/components";

export default function ItemPage() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();

    return (
        <div className="p-8 md:p-16 max-w-4xl mx-auto">
            <ItemCustomizationForm
                baseItemId={Number(id)}
                onSubmitSuccess={() => router.push("/checkout")}
            />
        </div>
    );
}
