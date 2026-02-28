"use client";

import Image from "next/image";
import { PaymentPage } from "@zorgo-website-core";

export default function Payment() {
	return (
		<PaymentPage taxRate={0.06} methodId={2}>
			<Image
				src="/static/assets/home/tacosdeal.jpeg"
				alt=""
				className="img-fluid rounded-4 border border-5"
				width={1920}
				height={1080}
			/>
		</PaymentPage>
	);
}
