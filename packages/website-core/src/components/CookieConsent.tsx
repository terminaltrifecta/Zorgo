"use client";

import React, { useEffect, useState } from "react";
import { Transition } from "@headlessui/react";
import { WebsiteCoreStore } from "@zorgo/universal/store";

export function CookieConsent() {
	const consentAnswered = WebsiteCoreStore((s) => s.consentAnswered);
	const [mounted, setMounted] = useState(false);
	useEffect(() => { setMounted(true); }, []);

	if (!mounted) return null;

	return (
		<Transition
			show={!consentAnswered}
			enter="transition-opacity duration-300"
			enterFrom="opacity-0"
			enterTo="opacity-100"
			leave="transition-opacity duration-200"
			leaveFrom="opacity-100"
			leaveTo="opacity-0">
			<div
				className="fixed inset-x-0 bottom-0 z-[9999] flex flex-col items-center justify-center gap-4 bg-black/85 px-6 py-4 text-center text-sm text-white backdrop-blur md:flex-row"
				role="alert"
				aria-live="polite">
				<p className="m-0">
					We use cookies to improve your experience and collect anonymous usage
					data.
				</p>
				<div className="flex shrink-0 flex-wrap items-center justify-center gap-2">
					<button
						type="button"
						className="whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium text-zinc-500 hover:border-zinc-600 hover:bg-zinc-900 hover:text-zinc-400"
						onClick={() => WebsiteCoreStore.getState().setConsent(false)}>
						Reject
					</button>
					<button
						type="button"
						className="whitespace-nowrap rounded-md bg-white px-5 py-2 text-sm font-semibold text-black transition-colors hover:bg-gray-400"
						onClick={() => WebsiteCoreStore.getState().setConsent(true)}>
						Accept
					</button>
				</div>
			</div>
		</Transition>
	);
}
