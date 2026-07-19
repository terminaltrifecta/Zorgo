"use client";

import { useEffect, useState } from "react";
import { useModal } from "@zorgo/next";
import { MODAL_COMPONENTS } from "./ModalRegistry";

// This is your modal shell — style it however you like (it uses the generated
// brand tokens by default). It renders whatever modal is on top of the stack,
// looking the component up in ./ModalRegistry. Open modals from anywhere with
// `useModal().open("YOUR_MODAL", props)`.
export default function ModalHost() {
    const { current, isOpen, close } = useModal();

    // enter transition: mount at 0, flip to 1 on the next frame
    const [shown, setShown] = useState(false);
    useEffect(() => {
        if (!isOpen) return setShown(false);
        const id = requestAnimationFrame(() => setShown(true));
        return () => cancelAnimationFrame(id);
    }, [isOpen]);

    // Escape closes
    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [isOpen, close]);

    if (!isOpen || !current) return null;

    const Modal = MODAL_COMPONENTS[current.type];
    if (!Modal) {
        console.warn(`[ModalHost] no component registered for "${current.type}"`);
        return null;
    }

    return (
        <div
            className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-opacity duration-200 ${
                shown ? "opacity-100" : "opacity-0"
            }`}
        >
            <div className="absolute inset-0 bg-black/50" onClick={close} />
            <div
                className={`relative max-h-[90vh] w-full max-w-2xl overflow-auto rounded-2xl border-2 border-foreground/10 bg-background-elevated p-6 text-foreground shadow-lg transition-transform duration-200 ${
                    shown ? "scale-100" : "scale-95"
                }`}
            >
                <Modal {...(current.props as object)} />
            </div>
        </div>
    );
}
// ponytail: no leave animation — unmount is instant. Add an exit state if the
// snap-close bothers you.
