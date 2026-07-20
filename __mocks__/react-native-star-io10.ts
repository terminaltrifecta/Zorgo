// ponytail: hardware SDK boundary stub — tests inject fake Printer objects directly,
// so real behavior here is never exercised, only module-load safety.
export const InterfaceType = {
	Bluetooth: "Bluetooth",
	BluetoothLE: "BluetoothLE",
	Usb: "Usb",
	Lan: "Lan",
};

export const StarDeviceDiscoveryManagerFactory = {
	create: async () => ({
		startDiscovery: async () => {},
		stopDiscovery: async () => {},
	}),
};

export class StarConnectionSettings {}
export class StarXpandCommand {}
export class StarIO10InUseError extends Error {}
