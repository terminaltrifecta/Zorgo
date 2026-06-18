"use client";

import dynamic from "next/dynamic";

const CateringPdfPreview = dynamic(() => import("./CateringPdfPreview"), { ssr: false });

export default function CateringPdfPreviewPage() {
	return <CateringPdfPreview />;
}
