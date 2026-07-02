// components/Button.jsx
import Link from "next/link";

export default function Button({
	text,
	url,
	size = "default",
	variant = "primary",
	target = "_self",
}: {
	text: string;
	url: string;
	size?: "sm" | "default";
	variant?: "primary" | "outline" | "ghost";
	target?: "_self" | "_blank";
}) {
	const base =
		"inline-block font-black uppercase tracking-wide rounded-full border-2 transition-colors duration-200 no-underline w-full text-center";

	const sizes = {
		sm: "text-xs py-2.5 px-5 leading-[14px]", // header nav button
		default: "text-lg py-5 px-8 leading-[18px]", // standard CTA
	};

	const variants = {
		primary:
			"bg-zestiaRed-500 text-white border-zestiaRed-500 hover:bg-zestiaRed-600 hover:border-zestiaRed-600 drop-shadow-xl",
		outline:
			"bg-transparent text-zestiaRed-500 border-zestiaRed-500 hover:bg-zestiaRed-500 hover:text-white",
		// white outline — used in red-background sections
		ghost:
			"bg-transparent text-white border-white hover:bg-white hover:text-zestiaRed-500",
	};

	const classes = `${base} ${sizes[size]} ${variants[variant]}`;

	const isExternal = url?.startsWith("http");

	if (isExternal) {
		return (
			<a
				href={url}
				target={target || "_blank"}
				rel="noopener noreferrer"
				className={classes}>
				{text}
			</a>
		);
	}

	return (
		<Link href={url} target={target} className={classes}>
			{text}
		</Link>
	);
}
