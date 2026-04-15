import "bootstrap/dist/css/bootstrap.css";
import Link from "next/link";

const footerSections = [
	{
		title: "Frontera Grill",
		content: [
			{
				label: `15318 E Jefferson Ave Grosse Pointe Park, MI 48230`,
				href: "https://maps.app.goo.gl/CyoLADT8UDprQhjW8",
			},

		],
	},
	{
		title: "Open All Week",
		content: [
			{
				label: "Monday - Saturday: 9AM - 10PM",
			},
			{
				label: "Sunday: 9AM - 8PM",
			},
		],
	},
	{
		title: "Get In Contact!",
		content: [
			{
				label: "(313) 332-0037",
				href: "tel:+13133320037",
			},

		],
	},
];

export default function Footer() {
	return (
		<footer className="relative overflow-hidden border-t border-fronteraWhite/10 bg-[linear-gradient(180deg,#261a14_0%,#1d1d1e_28%,#120f10_100%)] text-fronteraWhite">
			<div className="absolute inset-0 opacity-20">
				<div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-fronteraRed-400 to-transparent" />
				<div className="absolute -top-16 left-[-8rem] h-48 w-48 rounded-full bg-fronteraRed-500/20 blur-3xl" />
				<div className="absolute bottom-[-6rem] right-[-4rem] h-40 w-40 rounded-full bg-fronteraGreen-500/10 blur-3xl" />
			</div>

			<div className="content-container relative py-14 md:py-16">
				<div className="border border-[#d8c2a5]/20 bg-fronteraWhite/[0.04] px-6 py-8 shadow-[0_18px_40px_rgba(0,0,0,0.28)] backdrop-blur-sm md:px-8">
					<div className="grid w-full grid-cols-1 gap-8 sm:grid-cols-3 sm:gap-6 md:gap-8">
						{footerSections.map((section, index) => (
							<div
								key={section.title}
								className={`min-w-0 space-y-3 pt-4 sm:border-t-0 sm:pt-0 ${index > 0 ? "sm:border-l sm:border-fronteraWhite/10 sm:pl-5 md:pl-6" : ""
									}`}
							>

								<h3 className="text-md leading-loose text-fronteraWhite">
									{section.title}
								</h3>
								<div className="space-y-2 text-sm leading-6 text-fronteraWhite/72">
									{section.content.map((item) =>
										item.href ? (
											<a
												key={item.label}
												href={item.href}
												target={item.href.startsWith("http") ? "_blank" : undefined}
												rel={item.href.startsWith("http") ? "noreferrer" : undefined}
												className="block text-inherit whitespace-pre-wrap no-underline transition-colors hover:text-fronteraRed-300"
											>
												{item.label}
											</a>
										) : (
											<p key={item.label} className="text-inherit">
												{item.label}
											</p>
										)
									)}
								</div>
							</div>
						))}
					</div>
				</div>

				<div className="flex flex-col gap-4 border-t border-fronteraWhite/10 pt-6 text-sm text-fronteraWhite/60 md:flex-row md:items-center md:justify-between">
					<p className="text-inherit">
						© {new Date().getFullYear()} Frontera Grill. Fresh off the griddle.
					</p>
					<div className="flex flex-wrap items-center gap-4 font-brand uppercase tracking-[0.18em]">
						<Link
							href="/menu"
							className="text-fronteraWhite/72 no-underline transition-colors hover:text-fronteraRed-300"
						>
							Menu
						</Link>
						<Link
							href="/terms"
							className="text-fronteraWhite/72 no-underline transition-colors hover:text-fronteraRed-300"
						>
							Terms
						</Link>
						<Link
							href="/privacy"
							className="text-fronteraWhite/72 no-underline transition-colors hover:text-fronteraRed-300"
						>
							Privacy
						</Link>
					</div>
				</div>
			</div>
		</footer>
	);
}
