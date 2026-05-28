"use client";

import Link from "next/link";

const previews = [
	{
		href: "/ui-preview/onboarding/guest",
		title: "Guest state",
		description: "Request access form used for guests.",
	},
	{
		href: "/ui-preview/onboarding/onboarding",
		title: "Onboarding state",
		description: "Multi-step onboarding wizard for action-required accounts.",
	},
	{
		href: "/ui-preview/onboarding/wait",
		title: "Wait state",
		description: "Pending/requested access confirmation state.",
	},
] as const;

export default function OnboardingPreviewHubPage() {
	return (
		<div className="min-h-[calc(100vh-4.2rem)] px-4 py-12 sm:py-16">
			<div className="mx-auto w-full max-w-2xl">
				<div className="mb-8 rounded-2xl border border-faintWhite bg-primaryBg/70 p-5 sm:p-6">
					<h1 className="text-3xl font-semibold tracking-tight text-fontColor sm:text-4xl">
						Onboarding UI preview
					</h1>
					<p className="mt-2 text-white/65">
						This route is for visual iteration only and is intentionally outside
						the onboarding auth flow.
					</p>
				</div>

				<ul className="grid gap-4">
					{previews.map((item) => (
						<li key={item.href}>
							<Link
								href={item.href}
								className="block rounded-2xl border border-faintWhite bg-primaryBg/80 p-6 shadow-lg transition-colors hover:border-white/40 hover:bg-primaryBg"
							>
								<p className="text-xl font-semibold text-fontColor">{item.title}</p>
								<p className="mt-2 text-white/60">{item.description}</p>
								<p className="mt-4 font-mono text-xs text-zirple-200">{item.href}</p>
							</Link>
						</li>
					))}
				</ul>
			</div>
		</div>
	);
}
