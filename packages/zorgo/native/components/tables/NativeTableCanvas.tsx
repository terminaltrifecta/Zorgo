import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, LayoutChangeEvent, View } from "react-native";
import { Table } from "../../universal/schemas";
import useTableStore from "../../universal/store/TableStore";
import {
	computeFitViewport,
	getTablesBoundingBox,
} from "../../universal/utils/tableLayout";
import { TableBlock } from "./TableBlock";

const PIXELS_PER_UNIT = 80;

interface NativeTableCanvasProps {
	selectedTableNumber?: number;
	onSelect: (table: Table) => void;
}

export function NativeTableCanvas({
	selectedTableNumber,
	onSelect,
}: NativeTableCanvasProps) {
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

	// Show loading while: actively fetching, or not yet initialized (tables empty + no editorView)
	const showLoading = isLoading || (tables.length === 0 && editorView === null);
	const ready =
		!showLoading && containerSize !== null && tables.length > 0 && editorView !== null;

	return (
		<View style={{ flex: 1 }} onLayout={onLayout}>
			{showLoading ? (
				<View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
					<ActivityIndicator size="large" color="white" />
				</View>
			) : ready ? (
				(() => {
					const bbox = getTablesBoundingBox(tables);
					const { zoom } = computeFitViewport(
						bbox,
						containerSize!.w,
						containerSize!.h,
						PIXELS_PER_UNIT,
						{ min: 0.3, max: 1.5 },
					);
					const { centerX, centerY } = editorView!;
					const panX = containerSize!.w / 2 - centerX * PIXELS_PER_UNIT * zoom;
					const panY = containerSize!.h / 2 - centerY * PIXELS_PER_UNIT * zoom;

					return tables.map((table) => {
						const isSelectable =
							table.reservable === true && table.available !== false;
						return (
							<View
								key={table.table_number}
								style={{
									position: "absolute",
									left: panX + table.x * PIXELS_PER_UNIT * zoom,
									top: panY + table.y * PIXELS_PER_UNIT * zoom,
									width: table.w * PIXELS_PER_UNIT * zoom,
									height: table.h * PIXELS_PER_UNIT * zoom,
								}}
							>
								<TableBlock
									table={table}
									selected={table.table_number === selectedTableNumber}
									onPress={isSelectable ? onSelect : undefined}
								/>
							</View>
						);
					});
				})()
			) : null}
		</View>
	);
}
