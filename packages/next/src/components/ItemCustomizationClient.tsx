import { useRouter } from "next/navigation";
import { ItemCustomizationForm } from "./ItemCustomizationForm";

// The client half of @zorgo/next/item-page's ItemCustomizationView. It exists
// only to own the post-submit navigation: onSubmitSuccess is a function, which
// a Server Component cannot pass across the boundary.
export function ItemCustomizationClient({ baseItemId }: { baseItemId: number }) {
    const router = useRouter();

    return (
        <ItemCustomizationForm
            baseItemId={baseItemId}
            onSubmitSuccess={() => router.push("/menu")}
        />
    );
}
