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
import { Printer } from "@zorgo/universal/interfaces";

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



export default function AppStatusBar() {
	const insets = useSafeAreaInsets();
	const connectivityStatus = useLogStore((state) => state.connectivityStatus);
	const stripeConnectedReader = useStripeStore((state) => state.connectedReader);

	const [now, setNow] = useState(new Date());
	const isConnectivityChecked = connectivityStatus.lastChecked !== null;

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
