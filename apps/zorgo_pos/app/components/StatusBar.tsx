import { useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { format } from "date-fns";
import {
	Bluetooth,
	CreditCard,
	Globe,
	Printer as PrinterIcon,
	Server,
	Wifi,
} from "iconoir-react-native";
import useLogStore from "@zorgo/universal/store/LogStore";
import useStripeStore from "@zorgo/native/store/StripeStore";
import { PrinterStore } from "@zorgo/native/store";
import { Printer } from "@zorgo/native/store/PrinterUtils/types";

const COLOR_GREEN = "#22c55e";
const COLOR_RED = "#ef4444";
const COLOR_GRAY = "#6b7280";
const COLOR_UNKNOWN = "rgba(255,255,255,0.6)";

const ICON_SIZE = 16;
const ICON_STROKE = 2;
/**
 * 
		<Bluetooth
						width={ICON_SIZE}
						height={ICON_SIZE}
						strokeWidth={ICON_STROKE}
						color={getSignalColor(connectivityStatus.bluetooth, isConnectivityChecked)}
					/>
 */

function getSignalColor(value: boolean | null, checked: boolean): string {
	if (!checked) return COLOR_UNKNOWN;
	if (value === null) return COLOR_UNKNOWN;
	return value ? COLOR_GREEN : COLOR_RED;
}

export default function AppStatusBar() {
	const insets = useSafeAreaInsets();
	const connectivityStatus = useLogStore((state) => state.connectivityStatus);
	const discoveredPrinters = PrinterStore.getState().printers;
	const connectedPrinters = PrinterStore.getState().printers.filter((p: Printer) => p.PrinterConfig.connected);
	const stripeConnectedReader = useStripeStore((state) => state.connectedReader);

	const [now, setNow] = useState(new Date());
	const everConnectedPrinters = useRef<Set<string>>(new Set());
	const connectedSet = useMemo(
		() => new Set(connectedPrinters.map((printer: any) => printer.id)),
		[connectedPrinters],
	);
	const isConnectivityChecked = connectivityStatus.lastChecked !== null;

	useEffect(() => {
		const timer = setInterval(() => {
			setNow(new Date());
		}, 1000);
		return () => clearInterval(timer);
	}, []);

	useEffect(() => {
		for (const p of connectedPrinters) {
			everConnectedPrinters.current.add(p.id);
		}
	}, [connectedPrinters]);

	return (
		<View style={{ paddingTop: insets.top }} className="bg-black">
			<View className="h-8 flex-row items-center justify-between px-3">
				<View className="flex-row items-center gap-2">
					<Wifi
						width={ICON_SIZE}
						height={ICON_SIZE}
						strokeWidth={ICON_STROKE}
						color={getSignalColor(connectivityStatus.wifi, isConnectivityChecked)}
					/>
					<Globe
						width={ICON_SIZE}
						height={ICON_SIZE}
						strokeWidth={ICON_STROKE}
						color={getSignalColor(connectivityStatus.internet, isConnectivityChecked)}
					/>

					<Server
						width={ICON_SIZE}
						height={ICON_SIZE}
						strokeWidth={ICON_STROKE}
						color={getSignalColor(connectivityStatus.api, isConnectivityChecked)}
					/>
				</View>

				<Text className="text-[12px] text-white">
					{format(now, "EEE MMM d • h:mm:ss a")}
				</Text>

				<View className="flex-row items-center gap-2">
					<CreditCard
						width={ICON_SIZE}
						height={ICON_SIZE}
						strokeWidth={ICON_STROKE}
						color={stripeConnectedReader ? COLOR_GREEN : COLOR_RED}
					/>
					{discoveredPrinters.map((printer: any, index: number) => {
						const printerId = String(
							printer?.zorgoPrinterId || printer?.connectionSettings?.identifier || "",
						);
						const wasConnected = everConnectedPrinters.current.has(printerId);
						const isConnected = connectedSet.has(printerId);
						const color = isConnected
							? COLOR_GREEN
							: wasConnected
								? COLOR_RED
								: COLOR_GRAY;

						return (
							<PrinterIcon
								key={printerId || `printer-${index}`}
								width={ICON_SIZE}
								height={ICON_SIZE}
								strokeWidth={ICON_STROKE}
								color={color}
								accessibilityLabel={printer?.information?.model || "Printer"}
							/>
						);
					})}
				</View>
			</View>
		</View>
	);
}
