"use client";
import React from "react";
import { useRouter } from "next/navigation";

export default function WaitStatePage() {
	const router = useRouter();

	return (
		<div className="items-center justify-center flex flex-col h-[calc(100vh-200px)]">
			<div className=" flex flex-col ">
				<p className="text-center text-7xl font-bold text-fontColor">
					Hang in there 🎁
				</p>
				<p className="text-center font-xl text-fontColor opacity-75 w-[80%] max-w-[600px] m-auto my-10">
					Don't worry, we received your information. Once it's processed, one of
					our representatives will get back to you as soon as possible.
				</p>

				<button
					className="bg-zirple-200 p-4 px-8 rounded-2xl shadow-md"
					onClick={() => router.push("/")}>
					<p className="text-xl font-semibold text-white">Go Back to Home</p>
				</button>
			</div>
		</div>
	);
}
