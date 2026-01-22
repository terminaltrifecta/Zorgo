import React from "react";
import {
	View,
	Text,
	Pressable,
	TextInput,
	ScrollView,
	Button,
	TouchableOpacity,
} from "react-native";
import { PrinterStore } from "@zorgo/native/store";
import usePrintStore, {
	useGetPrinters,
	useGetSelectedPrinters,
	useGetStatus,
	useGetError,
	useGetPrinterDPI,
	useSetPrinterDPI,
	useGetReceiptTemplates,
} from "@zorgo/native/store/PrinterStore";
import Receipt from "@zorgo/native/components/Receipt";
import { openReceiptPreviewModal } from "../../components/ModalMounter";


const WHITE = "rgb(255,255,255)";
const BLACK = "rgb(75,75,100)";
const BLACK_75 = "rgba(75,75,100,.75)"
const BLACK_50 = "rgba(75,75,100,.5)";
const BLACK_15 = "rgba(75,75,100,.15)";
const SECONDARY_BG = "rgb(235,235,235)";


const PrinterSummary = ({
	name,
	connected,
}: {
	name: string;
	connected: boolean;
}) => {
	const PRIMARY = "rgb(157,67,255)";
  	const ON_PRIMARY = "white";

	return (
	<View
		className={`flex flex-row items-center justify-between p-4 rounded-lg mb-2 ${connected ? "bg-primary" : "bg-gray-200"}`}>
		<Text
			className={`text-xl font-bold ${connected ? "text-primaryText" : "text-gray-700"}`}>
			{name}
		</Text>
		<Text className={`${connected ? "text-primaryText" : "text-gray-500"}`}>
			{connected ? "Connected" : "Disconnected"}
		</Text>
	</View>);
};

const PrinterSettingsPage = () => {
	const discoveredPrinters = useGetPrinters();
	const selectedPrinters = useGetSelectedPrinters();
	const status = useGetStatus();
	const error = useGetError();

	const printerDPI = useGetPrinterDPI();
	const setPrinterDPI = useSetPrinterDPI;
	const receiptTemplates = useGetReceiptTemplates();
	const discoverPrinters = usePrintStore((state) => state.discoverStarPrinters);

	const onRescan = () => {
		try {
			discoverPrinters();
		} catch (e) {
			console.error("Failed to discover printers", e);
		}
	};

	const togglePrinter = (printer: any) => {
		PrinterStore.setState({ selectedPrinters: [printer] });
	};

	return (
		<ScrollView className="flex flex-col gap-8 pb-20">
			{/* Printers Section */}
			<View>
				<Text className="text-5xl font-bold text-primaryText mb-4">Printers</Text>
				<View className="flex flex-row gap-4 mb-4">
					<Pressable
						onPress={onRescan}
						className="bg-gray-400 p-4 rounded-xl self-start">
						<Text className="text-primaryText text-xl font-bold">
							Rescan Printers
						</Text>
					</Pressable>
				</View>

				{discoveredPrinters.length === 0 ? (
					<Text className="text-xl" style={{color:BLACK_75}}>No printers found.</Text>
				) : (
					discoveredPrinters.map((item: any, idx: number) => {
						const isSelected = selectedPrinters?.some(
							(p: any) =>
								p?.connectionSettings?.identifier ===
								item?.connectionSettings?.identifier
						);
						const name =
							item?.information?.model ||
							item?.connectionSettings?.identifier ||
							"Unknown Printer";
						return (
							<Pressable key={idx} onPress={() => togglePrinter(item)}>
								<PrinterSummary name={name} connected={!!isSelected} />
								<Text className="text-gray-500 ml-4 mb-2">
									Type: {item?.connectionSettings?.type} | ID:{" "}
									{item?.connectionSettings?.identifier}
								</Text>
							</Pressable>
						);
					})
				)}

				<View className="mt-4">
					<Text className="text-xl" style={{color:BLACK_75}}>Status: {status}</Text>
					{error && (
						<Text className="text-xl text-red-500">Error: {error}</Text>
					)}
				</View>
			</View>

			{/* Receipt Settings Section */}
			<View className="mt-8 border-t border-gray-300 pt-8">
				<Text className="text-4xl font-bold text-fontColor mb-4">
					Receipt Settings
				</Text>

				<View className="mb-8">
					<Text className="text-xl font-semibold text-fontColor mb-2">
						Receipt DPI
					</Text>
					<TextInput
						className="p-3 px-6 rounded-xl text-xl text-fontColor w-32"
						style={{backgroundColor:SECONDARY_BG}}
						keyboardType="numeric"
						defaultValue={printerDPI.toString()}
						onChangeText={(v) => {
							const dpi = Number(v);
							if (!isNaN(dpi)) setPrinterDPI(dpi);
						}}
					/>
				</View>

				<View>
					
					<Text className="text-xl font-semibold text-fontColor mb-2">
						Receipt Preview
					</Text>
					<Text className="text-lg mb-4" style={{color:BLACK_75}}>
						After printing your first receipt of the day, an example receipt
						will be displayed here.
					</Text>
					{receiptTemplates?.length > 0 ? (
						receiptTemplates.map((template) => (
							<View key={template.template_id} className="flex flex-row justify-between items-center border border-gray-300 p-4 bg-white rounded-2xl">
								<Text className="text-xl font-bold text-fontColor">
									Template: {template.template_name}
								</Text>
								<TouchableOpacity
									onPress={() => {
										openReceiptPreviewModal(template);
									}}>
									<View className="bg-primary p-2 rounded-lg">
										<Text className="text-primaryText text-xl font-bold">
											Preview
										</Text>
									</View>
								</TouchableOpacity>
							</View>
						))
					) : (
						<View className="p-8 rounded-2xl items-center" style={{backgroundColor:SECONDARY_BG}}>
							<Text className="text-xl text-gray-500">
								No receipt templates available.
							</Text>
						</View>
					)}
				</View>
			</View>
		</ScrollView>
	);
};

export default PrinterSettingsPage;
