import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, LayoutChangeEvent, Text, View } from "react-native";
import { Table } from "../../../universal/schemas";
import useTableStore from "../../../universal/store/TableStore";
import {
	computeFitViewport,
	getTablesBoundingBox,
} from "../../../universal/utils/tableLayout";
import { TableBlock } from "./TableBlock";

const PIXELS_PER_UNIT = 80;

interface TableCanvasProps {
	selectedTableNumber?: number;
	onSelect: (tableNumber: number) => void;
	textColor?: string;
}

export function TableCanvas({
	selectedTableNumber,
	onSelect,
	textColor = "white",
}: TableCanvasProps) {
	const tables = useTableStore((s) => s.tables);
	const isLoading = useTableStore((s) => s.isLoading);
	const editorView = useTableStore((s) => s.editorView);

	const [containerSize, setContainerSize] = useState<{
		w: number;
		h: number;
	} | null>(null);

	useEffect(() => {
		if (useTableStore.getState().tables.length === 0) {
			useTableStore.getState().initialize();
		}
	}, []);

	const onLayout = useCallback((e: LayoutChangeEvent) => {
		const { width, height } = e.nativeEvent.layout;
		setContainerSize({ w: width, h: height });
	}, []);

	const showLoading = isLoading || (tables.length === 0 && editorView === null);

	const layout = useMemo(() => {
		if (!containerSize || !tables.length || !editorView) return null;
		const bbox = getTablesBoundingBox(tables);
		const fit = computeFitViewport(
			bbox,
			containerSize.w,
			containerSize.h,
			PIXELS_PER_UNIT,
			{
				min: 0.3,
				max: 1.5,
			},
		);
		return {
			zoom: fit.zoom,
			panX: containerSize.w / 2 - fit.centerX * PIXELS_PER_UNIT * fit.zoom,
			panY: containerSize.h / 2 - fit.centerY * PIXELS_PER_UNIT * fit.zoom,
		};
	}, [tables, containerSize, editorView]);

	return (
		<View className="flex-1" onLayout={onLayout}>
			{showLoading ? (
				<View className="flex-1 items-center justify-center">
					<ActivityIndicator size="large" color="white" />
				</View>
			) : layout ? (
				<View className="flex-1">
					{tables.map((table) => {
						const isSelectable =
							table.reservable === true && table.available !== false;
						return (
							<View
								key={table.table_number}
								className="absolute"
								style={{
									left: layout.panX + table.x * PIXELS_PER_UNIT * layout.zoom,
									top: layout.panY + table.y * PIXELS_PER_UNIT * layout.zoom,
									width: table.w * PIXELS_PER_UNIT * layout.zoom,
									height: table.h * PIXELS_PER_UNIT * layout.zoom,
								}}>
								<TableBlock
									table={table}
									selected={table.table_number === selectedTableNumber}
									onPress={isSelectable ? () => onSelect(table.table_number) : undefined}
									textColor={textColor}
								/>
							</View>
						);
					})}
				</View>
			) : (
				<View className="flex-1 items-center justify-center">
					<Text className="text-white text-semibold">No tables found</Text>
				</View>
			)}
		</View>
	);
}
