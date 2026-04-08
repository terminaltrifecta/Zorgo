"use client";

import Image from "next/image";

export default function Home() {
	return (
		<div className="min-h-screen bg-fronteraBlack ">
			<section className="full-bleed h-[400px]">
				<div className="h-full w-full"> {/*replace with blender video */}
					<Image
						src="/static/assets/IMG_0112.jpg"
						alt="Frontera Grill"
						width={1920}
						height={1080}
						className="w-full h-full object-cover"
					/>
				</div>
			</section>

			<section className="content-container py-10 space-y-8">

				<h1 className="text-2xl font-[800] text-fronteraRed-400 leading-loose">Bienvenido to our diner!</h1>

				<p className="text-2xl">
					First body paragraph that shows what people want to see at first glance of the website. Lorem ipsum dolor sit amet consectetur adipisicing elit. Quisquam, quos.
				</p>

				<div className="h-full w-full full-bleed">
					<Image
						src="/static/assets/beautifulBlackboard.webp"
						alt="Frontera Grill"
						width={1920}
						height={1080}
						className="w-full h-full object-cover"
					/>
				</div>

			</section>

			<section className="content-container py-10 space-y-8">

				<h1 className="text-2xl font-[800] text-fronteraGreen-400 leading-loose">Announcements</h1>

				<p className="text-2xl">
					This text sits inside the shared content container, so it keeps
					horizontal padding away from the screen edge while staying centered
					on large displays.
				</p>

			</section>
		</div>
	);
}
