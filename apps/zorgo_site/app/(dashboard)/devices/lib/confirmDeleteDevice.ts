import { openConfirmationModal } from "@/components/ModalMounter";
import type { ManagedDevice } from "../components/DeviceRow";
import { deleteManagedDevice } from "./devicesApi";

export function confirmDeleteDevice(
	device: ManagedDevice,
	options?: { onDeleted?: () => void | Promise<void> },
) {
	const label = device.deviceName || `Device ${device.deviceId}`;

	openConfirmationModal({
		header: "Remove device",
		subtitle: label,
		description:
			"This permanently removes the device and revokes all location access. It will need to be paired again before reconnecting.",
		confirm: {
			text: "Remove device",
			variant: "destructive",
			dismissMode: "close",
			handle: async () => {
				await deleteManagedDevice(device.deviceId);
				await options?.onDeleted?.();
			},
		},
		reject: {
			text: "Cancel",
			dismissMode: "back",
		},
	});
}
