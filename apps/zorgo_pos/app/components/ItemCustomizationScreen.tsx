import { useEffect } from "react";
import { openVariantSelectionModal } from "../components/ModalMounter";

/**
 * DEPRECATED: `ItemCustomizationScreen`
 *
 * Historically this file rendered an overlay-style modal directly.
 * The POS app has moved to the ModalStore + ModalMounter architecture (like the web app):
 *   - `openModal({ type, props })`
 *   - `ModalMounter` renders the modal based on the stack
 *
 * This component remains as a thin compatibility wrapper so old call-sites don't crash,
 * but it no longer renders UI. Prefer calling `openVariantSelectionModal(baseItemId)` directly.
 */

export interface ItemCustomizationScreenProps {
    baseItemId: number;
    onClose?: () => void;
}

export default function ItemCustomizationScreen({
    baseItemId,
}: ItemCustomizationScreenProps) {
    useEffect(() => {
        openVariantSelectionModal(baseItemId);
    }, [baseItemId]);

    return null;
}
