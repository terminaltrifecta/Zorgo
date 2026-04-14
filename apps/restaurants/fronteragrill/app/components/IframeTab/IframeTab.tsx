import type { CSSProperties } from "react";

type IframeTabProps = {
	iframeLink: string;
	loading?: "lazy" | "eager";
	text?: string;
	className?: string;
	iframeClassName?: string;
	style?: CSSProperties;
};

export default function IframeTab({
	iframeLink,
	loading = "lazy",
	text,
	className = "",
	iframeClassName = "",
	style,
}: IframeTabProps) {
	return (
		<div
			className={`flex flex-col items-stretch gap-4 text-left ${className}`.trim()}>
			{text ? (
				<p className="text-lg font-semibold text-fronteraWhite md:text-xl">
					{text}
				</p>
			) : null}
			<div className="aspect-video w-full min-h-[280px] overflow-hidden rounded-lg border border-[#d8c2a5]/25 bg-[#1d1d1e] md:min-h-[360px]">
				<iframe
					src={iframeLink}
					title="Google Map — Frontera Grill"
					className={`h-full min-h-full w-full border-0 ${iframeClassName}`.trim()}
					style={style}
					loading={loading}
					allowFullScreen
					referrerPolicy="no-referrer-when-downgrade"
				/>
			</div>
		</div>
	);
}
