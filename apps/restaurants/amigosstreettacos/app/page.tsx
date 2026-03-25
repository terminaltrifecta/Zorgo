"use client";
import Image from "next/image";
import Hero from "./components/Hero";
import { getDay, startOfWeek, getDayOfYear, formatDate } from "date-fns";
import FeaturedSection from "./components/Featured/Section";
import Button from "./components/Button";

/*

i need to get featured dishes by their item id. the card should return their name, ingredients, and image
*/
function Banner() {
	return (
		<div className="relative w-full h-[150px] flex flex-row overflow-hidden md:w-2/3 mx-auto md:p-0 p-2">

			{/* Background layer */}
			<div
				className="
					absolute left-0 right-0
					-top-6 -bottom-6
					bg-gradient-to-r from-[rgba(227,204,77,0.3)] to-[rgb(239,38,38,0.3)]
					[mask-image:linear-gradient(to_bottom,transparent,black_25%,black_75%,transparent)]
					[-webkit-mask-image:linear-gradient(to_bottom,transparent,black_25%,black_75%,transparent)]
				"
			/>

			{/* Content */}
			<div className="relative flex w-full h-full ">
				<div className="flex-[2] p-2 content-center">
					<h1 className="text-2xl font-bold text-black">
						Still scrolling?
					</h1>
				</div>

				<div className="flex-[3] flex flex-col h-full ">

					<div className="flex-[1]  ">
						<p className="text-lg text-black md:text-xl text-center">
							Order quick and easy with no sign up today! Terms apply.
						</p>
					</div>

					<div className="flex-[2] flex justify-center items-center py-2  h-full">
						<Button className="w-full h-full md:w-[80%]" variant="red">
							Place your order
						</Button>
					</div>


				</div>
			</div>

		</div>
	)
}
function Blurb({ title, paragraph, img, color, textColor }: { title: string, paragraph: string, img: string, color: string, textColor: string }) {
	return (
		<div className="flex flex-col md:flex-row mx-auto md:rounded-2xl md:overflow-hidden">
			<div className={`w-full ${color}  px-4 py-6 flex-[1] space-y-4`}>
				<h1 className={`text-4xl font-bold ${textColor}`}>
					{title}
				</h1>

				<p className={`text-lg leading-loose ${textColor}`}>
					{paragraph}
				</p>

			</div>
			<div className="flex-[3] relative min-h-[250px] min-w-[250px] md:flex-[1] ">
				<Image
					src={img}
					alt="Amigos Street Tacos"
					fill
					className="object-cover h-full w-full"
				/>
			</div>




		</div>
	)
}


export default function Home() {
	return (
		<>
			<Hero />

			<div className="space-y-12 md:w-[80%] mx-auto">
				<FeaturedSection />
				<Blurb
					color={"bg-amigosyellow"}
					textColor={"text-black"}
					title={"We hope you're hungry!"}
					paragraph={`
					Buenos días! From our kitchens to your table, Amigos Street Tacos brings the delicious, 
					fresh flavors of Mexico City to Sterling Heights, St. Clair Shores, and Southgate Michigan. 
					Whether you're craving melt-in-your-mouth birria tacos, smoky al pastor, or a 
					loaded carne asada burrito, every dish is made to give you a taste of Mexico. 
					Dine in, carry out, or delivery, we're open daily and ready to feed you.
					Don't believe us? Order online and try for ourself!
					`}
					img={"/static/assets/about/amigosgrub.jpg"}
				/>

				<Blurb
					color={"bg-amigosred"}
					textColor={"text-white"}
					title={"Feeding a Crowd? We've Got You Covered"}
					paragraph={`
					Amigos Street Tacos isn't just your favorite lunch spot; we cater too! 
				Whether it's a birthday party, office event, or backyard gathering, 
				our catering trays bring the full Amigos experience to you: 
				slow-cooked birria, classic carne asada, smoky al pastor, and all the toppings you can dream up. 
				Available across our Sterling Heights, St. Clair Shores, and Southgate locations, 
				inquire with us over the phone to place your order! We've got you covered.
					`}
					img={"/static/assets/about/amigosgrub.jpg"}
				/>


				<Banner />



			</div>
		</>
	);
}