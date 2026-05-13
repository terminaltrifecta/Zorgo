"use client";

import IframeTab from "../components/IframeTab/IframeTab";

export default function Locations() {
	return (
		<div className="min-h-screen bg-fronteraBlack font-[family-name:var(--font-body),cursive] text-fronteraWhite">
			<div className="content-container space-y-8 py-10 text-left">
				<h1 className="text-2xl font-[800] leading-loose text-fronteraRed-400">
					Locations
				</h1>
				<p className="max-w-2xl text-lg leading-relaxed text-fronteraWhite/85">
					Come and visit us. We&apos;re easy to find on the map below.
				</p>
				<IframeTab
					iframeLink="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2947.3965647061577!2d-82.93702332352105!3d42.37669783404974!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x8824d54a7e23efc5%3A0x6169f58de39d06a8!2sFrontera%20Grill!5e0!3m2!1sen!2sus!4v1708196467068!5m2!1sen!2sus"
					loading="lazy"
					text="Come and visit our location. We're waiting."
				/>
			</div>
		</div>
	);
}
