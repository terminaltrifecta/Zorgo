import { useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { format } from "date-fns";
import {
	CreditCard,
	Globe,
	Printer as PrinterIcon,
	Server,
	Wifi,
} from "iconoir-react-native";
import { useConnectivity } from "../hooks/useConnectivity";
import useStripeStore from "@zorgo/native/store/StripeStore";
import { PrinterStore } from "@zorgo/native/store";
import { useStoreStatus } from "../hooks/useStoreStatus";

const COLOR_GREEN = "#22c55e";
const COLOR_RED = "#ef4444";
const COLOR_GRAY = "#6b7280";
const COLOR_UNKNOWN = "rgba(255,255,255,0.6)";

const ICON_SIZE = 16;
const ICON_STROKE = 2;


function getSignalColor(value: boolean | null, checked: boolean): string {
	if (!checked) return COLOR_UNKNOWN;
	if (value === null) return COLOR_UNKNOWN;
	return value ? COLOR_GREEN : COLOR_RED;
}



function StatusPill({ label, className }: { label: string; className: string }) {
	return (
		<View className={`rounded px-2 ${className}`}>
			<Text className="text-xs font-bold text-white uppercase">{label}</Text>
		</View>
	);
}

export default function AppStatusBar() {
	const insets = useSafeAreaInsets();
	const conn = useConnectivity();
	const stripeConnectedReader = useStripeStore((state) => state.connectedReader);
	const { forceClosed, deliveryPaused } = useStoreStatus();

	const [now, setNow] = useState(new Date());

	// subscription
	const discoveredPrintersLength = PrinterStore((state) => state.discoveredPrinters.star.length + state.discoveredPrinters.epson.length);
	const connectedPrintersLength = PrinterStore((state) => Array.from(state.printers.entries()).filter(([_, printer]) => printer.info.isConnnected).length);

	useEffect(() => {
		const timer = setInterval(() => {
			setNow(new Date());
		}, 1000);
		return () => clearInterval(timer);
	}, []);


	return (
		<View style={{ paddingTop: insets.top }} className="bg-black">
			<View className="h-8 flex-row items-center justify-between px-3">
				<View className="flex-row items-center gap-2">
					<Wifi
						width={ICON_SIZE}
						height={ICON_SIZE}
						strokeWidth={ICON_STROKE}
						color={getSignalColor(conn.wifi, conn.checked)}
					/>
					<Globe
						width={ICON_SIZE}
						height={ICON_SIZE}
						strokeWidth={ICON_STROKE}
						color={getSignalColor(conn.internet, conn.checked)}
					/>

					<Server
						width={ICON_SIZE}
						height={ICON_SIZE}
						strokeWidth={ICON_STROKE}
						color={getSignalColor(conn.api, conn.checked)}
					/>
				</View>

				<View className="flex-row items-center gap-2">
					<Text className="text-xs text-white">
						{format(now, "EEE MMM d • h:mm:ss a")}
					</Text>
					{forceClosed ? (
						<StatusPill className="bg-red-500" label="Store closed" />
					) : deliveryPaused ? (
						<StatusPill className="bg-amber-500" label="Delivery paused" />
					) : null}
				</View>

				<View className="flex-row items-center gap-2">
					<CreditCard
						width={ICON_SIZE}
						height={ICON_SIZE}
						strokeWidth={ICON_STROKE}
						color={stripeConnectedReader ? COLOR_GREEN : COLOR_RED}
					/>
					{discoveredPrintersLength > 0 ? (
						<PrinterIcon
							width={ICON_SIZE}
							height={ICON_SIZE}
							strokeWidth={ICON_STROKE}
							color={COLOR_GRAY}
						/>
					) : null}
					{connectedPrintersLength > 0 ? (
						<PrinterIcon
							width={ICON_SIZE}
							height={ICON_SIZE}
							strokeWidth={ICON_STROKE}
							color={COLOR_GREEN}
						/>
					) : null}
				</View>
			</View>
		</View>
	);
}
