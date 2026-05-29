import type { Component } from "@zorgo/universal/interfaces";
import { useModalStore } from "@zorgo/universal/store/ModalStore";

export function openComponentModal(component?: Component) {
    useModalStore.getState().openModal({
        type: "COMPONENT_MODAL",
        props: { component },
    });
}
