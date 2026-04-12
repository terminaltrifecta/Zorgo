"use client";

import Image from "next/image";
import Link from "next/link";

import Announcements from "../components/ui/Announcements";


const AnnouncementsDummyData = [
	{
		title: "Announcement 1",
		description: "# This is the description of the announcement",
		timePosted: new Date("2026-04-01T12:00:00Z"),
		link: "/announcements/announcement-1",
	}, {
		title: "Announcement 2 except this one has a very long title",
		description: "# This is the description of the announcement",
		timePosted: new Date("2026-04-05T12:00:00Z"),
	}, {
		title: "Announcement 3",
		description: "# This is the description of the announcement",
		timePosted: new Date("2026-04-10T12:00:00Z"),
	}
]

export function Button({ url, text }: { url: string, text: string }) {
	return (
		<Link
			href={url}
			className="inline-flex items-center justify-center rounded-sm border-2 border-fronteraBlack bg-fronteraWhite px-6 py-3 font-semibold uppercase tracking-[0.18em] text-fronteraBlack shadow-[4px_4px_0_0_#1d1d1e] transition-transform duration-200 hover:-translate-y-1"
		>
			{text}
		</Link>
	)
}

export default function Home() {
	return (
		<div className="min-h-screen bg-fronteraBlack ">
			<section className="full-bleed relative overflow-visible">
				<Image
					src="/static/assets/beautifulBlackboard.webp"
					alt="Frontera Grill"
					width={1920}
					height={1080}
					className="block h-[30rem] w-full object-cover md:h-[42rem]"
				/>

				<div className="absolute inset-0 bg-gradient-to-t from-fronteraBlack via-fronteraBlack/25 to-transparent" />

				<div className="absolute inset-x-0 bottom-0 translate-y-1/3">
					<div className="content-container">
						<div className="max-w-sm rotate-[-2deg] space-y-4 border border-[#dcc7a7] bg-fronteraWhite px-5 py-5 text-fronteraBlack shadow-[0_14px_30px_rgba(0,0,0,0.35)] md:px-6">
							<p className="text-xs font-semibold uppercase tracking-[0.24em] text-fronteraRed-500">
								Fresh Off The Griddle
							</p>
							<p className="text-base leading-7 text-fronteraBlack">
								Tacos, burritos, and diner favorites written up like tonight&apos;s specials.
							</p>
							<Button url="/menu" text="View Menu" />
						</div>
					</div>
				</div>

			</section>

			<section className="content-container space-y-8 pt-32 pb-10">

				<h1 className="text-2xl font-[800] text-fronteraRed-400 leading-loose">Bienvenido to our diner!</h1>

				<p className="text-2xl">
					First body paragraph that shows what people want to see at first glance of the website. Lorem ipsum dolor sit amet consectetur adipisicing elit. Quisquam, quos.
				</p>



			</section>

			<section className="content-container py-10 space-y-8">

				<h1 className="text-2xl font-[800] text-fronteraGreen-400 leading-loose">Announcements</h1>

				<Announcements announcements={AnnouncementsDummyData} />

			</section>
		</div>
	);
}
