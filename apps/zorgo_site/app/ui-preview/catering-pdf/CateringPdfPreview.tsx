"use client";
import { useEffect, useRef, useState } from "react";
import { BlobProvider } from "@react-pdf/renderer";
import * as pdfjs from "pdfjs-dist";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
	"pdfjs-dist/build/pdf.worker.mjs",
	import.meta.url,
).toString();
import { CateringOrderDocument } from "@zorgo/backend/cateringPdf";

const mockOrder = {
	order_id: 5691,
	order_code: "ABC",
	location_name: "Warren",
	customer: {
		first_name: "John",
		last_name: "Smith",
		phone: "3125550100",
		email: "jane@example.com",
	},
	time_requested: new Date("2026-07-04T18:00:00").toISOString(),
	items: [
		{
			order_item_id: 14506,
			item_id: 386,
			name: "Gyro Bar",
			quantity: 100,
			price: 0,
			category_id: 1,
			selections: [
				{
					rule_id: 438,
					group_name: "Beverages",
					selections: [
						{ type: "item", id: 1, name: "Unsweetened Pure Leaf Tea", quantity: 1, upcharge: 0 },
					],
				},
				{
					rule_id: 439,
					group_name: "Spinach Pie",
					selections: [
						{ type: "item", id: 2, name: "Spinach Pies", quantity: 1, upcharge: 0 },
					],
				},
				{
					rule_id: 443,
					group_name: "Choose your spreads",
					selections: [
						{ type: "component", id: 10, name: "Garlic Sauce", quantity: 1, upcharge: 0 },
						{ type: "component", id: 11, name: "Yogurt Cucumber & Garlic Sauce", quantity: 1, upcharge: 0 },
					],
				},
				{
					rule_id: 446,
					group_name: "Protein Choice",
					selections: [
						{ type: "component", id: 20, name: "Traditional Gyro", quantity: 1, upcharge: 0 },
						{ type: "component", id: 21, name: "Grilled Chicken Breast", quantity: 1, upcharge: 0 },
					],
				},
				{
					rule_id: 444,
					group_name: "Pita Chips",
					selections: [
						{ type: "item", id: 3, name: "Regular Pita Chips", quantity: 1, upcharge: 0 },
					],
				},
				{
					rule_id: 445,
					group_name: "Trays",
					selections: [
						{ type: "item", id: 4, name: "French Fries", quantity: 1, upcharge: 0 },
						{ type: "item", id: 5, name: "Greek Fries", quantity: 1, upcharge: 0 },
					],
				},
			],
		},
	],
	subtotal: 45000,
	service_fee: 2250,
	tax: 4725,
	total: 51975,
} as any;

const mockFranchise = { name: "Zestia" } as any;

const mockComponents = [
	{ id: 20, name: "Traditional Gyro", quantity_servings: 112 },
	{ id: 21, name: "Grilled Chicken Breast", quantity_servings: 111 },
	{ id: 10, name: "Garlic Sauce", quantity_servings: 223 },
	{ id: 11, name: "Yogurt Cucumber & Garlic Sauce", quantity_servings: 223 },
] as any;

function PdfPage({ pdfDoc, pageNum }: { pdfDoc: PDFDocumentProxy; pageNum: number }) {
	const canvasRef = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		let active = true;
		let renderTask: RenderTask | null = null;

		pdfDoc.getPage(pageNum).then((page) => {
			if (!active || !canvasRef.current) return;
			const viewport = page.getViewport({ scale: 1.5 });
			const canvas = canvasRef.current;
			canvas.width = viewport.width;
			canvas.height = viewport.height;
			const ctx = canvas.getContext("2d");
			if (!ctx) return;
			renderTask = page.render({ canvasContext: ctx, viewport });
			renderTask.promise.catch((err) => {
				if (active) console.error("PDF page render failed:", err);
			});
		}).catch((err) => {
			if (active) console.error("PDF getPage failed:", err);
		});

		return () => {
			active = false;
			renderTask?.cancel();
		};
	}, [pdfDoc, pageNum]);

	return (
		<canvas
			ref={canvasRef}
			style={{ display: "block", margin: "0 auto 24px", boxShadow: "0 4px 16px rgba(0,0,0,0.4)", maxWidth: "100%" }}
		/>
	);
}

function PdfCanvas({ blob }: { blob: Blob }) {
	const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);

	useEffect(() => {
		let active = true;
		const url = URL.createObjectURL(blob);
		const task = pdfjs.getDocument({ url });

		task.promise.then((doc) => {
			if (active) setPdfDoc(doc);
			else doc.destroy();
		}).catch((err) => {
			if (active) console.error("PDF load failed:", err);
		});

		return () => {
			active = false;
			task.destroy();
			URL.revokeObjectURL(url);
		};
	}, [blob]);

	if (!pdfDoc) return <div style={{ padding: 24, color: "#fff" }}>Rendering pages...</div>;

	return (
		<div style={{ background: "#666", padding: 24, minHeight: "100vh" }}>
			{Array.from({ length: pdfDoc.numPages }, (_, i) => (
				<PdfPage key={i + 1} pdfDoc={pdfDoc} pageNum={i + 1} />
			))}
		</div>
	);
}

export default function CateringPdfPreview() {
	return (
		<BlobProvider
			document={
				<CateringOrderDocument
					order={mockOrder}
					franchise={mockFranchise}
					components={mockComponents}
					showPrices={false}
				/>
			}
		>
			{({ blob, loading, error }) => {
				if (loading) return <div style={{ padding: 24 }}>Generating PDF...</div>;
				if (error || !blob) return <div style={{ padding: 24 }}>Error generating PDF</div>;
				return <PdfCanvas blob={blob} />;
			}}
		</BlobProvider>
	);
}
