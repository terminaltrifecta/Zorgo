import { useModalStore } from "@zorgo/universal/store/ModalStore";
import type { ManagedDevice } from "@/components/devices/deviceTypes";

export function openDeviceModal(
    device: ManagedDevice,
    options?: { onChanged?: () => void | Promise<void> },
) {
    useModalStore.getState().openModal({
        type: "DEVICE_MODAL",
        props: {
            device,
            onChanged: options?.onChanged,
        },
    });
}
