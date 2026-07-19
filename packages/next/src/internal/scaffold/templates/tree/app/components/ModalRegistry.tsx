"use client";

import { useModal } from "@zorgo/next";

// Every modal your app can open lives in this map, keyed by the string you pass
// to `useModal().open(type, props)`. Add a component, give it a key, done.
export const MODAL_COMPONENTS: Record<string, React.ComponentType<any>> = {
    EXAMPLE_MODAL: ExampleModal,
    CONFIRM_MODAL: ConfirmModal,
};

// --- example modals (delete these once you have your own) ---------------------

// Open with: useModal().open("EXAMPLE_MODAL", { title: "Hi" })
function ExampleModal({ title }: { title?: string }) {
    const { close } = useModal();
    return (
        <div className="flex flex-col gap-4">
            <h2 className="text-xl font-semibold">{title ?? "Example modal"}</h2>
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
                <button onClick={close} className="rounded-lg bg-foreground/10 px-4 p-2">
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
