"use client";

import { useLocation, useModal } from "@zorgo/next";
import { FindLocation } from "@zorgo/next/components";
import { ClientItemForm } from "./ClientItemForm";
import type { Location, OrderItem } from "@zorgo/next";

// Every modal your app can open lives in this map, keyed by the string you pass
// to `useModal().open(type, props)`. Add a component, give it a key, done.
export const MODAL_COMPONENTS: Record<string, React.ComponentType<any>> = {
    EXAMPLE_MODAL: ExampleModal,
    CONFIRM_MODAL: ConfirmModal,
    FIND_LOCATION_MODAL: FindLocationModal,
    EDIT_ITEM_MODAL: EditItemModal,
};

// --- example modals (delete these once you have your own) ---------------------

// Open with: useModal().open("EXAMPLE_MODAL", { title: "Hi" })
function ExampleModal({ title }: { title?: string }) {
    const { close } = useModal();
    return (
        <div className="flex flex-col gap-4">
            <h2 className="text-xl font-semibold">
                {title ?? "Example modal"}
            </h2>
            <p className="opacity-75">
                This modal came from ModalRegistry and is rendered by ModalHost.
            </p>
            <button
                onClick={close}
                className="self-end rounded-lg bg-primary px-4 p-2 text-primary-foreground"
            >
                Got it
            </button>
        </div>
    );
}

// Open with: useModal().open("CONFIRM_MODAL", { message, onConfirm })
function ConfirmModal({
    message,
    onConfirm,
}: {
    message: string;
    onConfirm: () => void;
}) {
    const { close } = useModal();
    return (
        <div className="flex flex-col gap-4">
            <p>{message}</p>
            <div className="flex justify-end gap-2">
                <button
                    onClick={close}
                    className="rounded-lg bg-foreground/10 px-4 p-2"
                >
                    Cancel
                </button>
                <button
                    onClick={() => {
                        onConfirm();
                        close();
                    }}
                    className="rounded-lg bg-primary px-4 p-2 text-primary-foreground"
                >
                    Confirm
                </button>
            </div>
        </div>
    );
}

// Opened from the cart's pencil button to re-customize an item in place.
function EditItemModal({
    baseItemId,
    seed,
    editIndex,
}: {
    baseItemId: number;
    seed: OrderItem;
    editIndex: number;
}) {
    const { close } = useModal();
    return (
        <ClientItemForm
            baseItemId={baseItemId}
            seed={seed}
            editIndex={editIndex}
            onSubmitSuccess={close}
        />
    );
}

// Open with: useModal().open("FIND_LOCATION_MODAL")
function FindLocationModal() {
    const { close } = useModal();
    const { availableLocations, currentLocation, setLocation } = useLocation();

    function handleSelect(location: Location) {
        setLocation(location);
        close();
    }

    return (
        <div className="flex flex-col gap-4">
            <h2 className="text-xl font-semibold">Select a location</h2>
            <FindLocation
                locations={availableLocations}
                initialSelected={currentLocation}
                onSelect={handleSelect}
            />
        </div>
    );
}
