"use client";
import Image from "next/image";
import Hero from "./components/Hero";
import { getDay, startOfWeek, getDayOfYear, formatDate } from "date-fns";
import FeaturedSection from "./components/Featured/Section";
import Button from "./components/Button";
import Link from "next/link";
import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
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
						<Link href="/menu" className="no-underline w-full h-full">
							<Button className="w-full h-full md:w-[80%]" variant="red">
								Place your order
							</Button>
						</Link>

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

function FAQAccordion() {

	const [openQuestion, setOpenQuestion] = useState<number | null>(null);
	const toggleQuestion = (id: number) => {
		if (openQuestion === id) {
			setOpenQuestion(null);
		} else {
			setOpenQuestion(id);
		}
	}
	const faqs = [
		{
			id: 1,
			question: "Do you have food near me?",
			answer: "Yes, we hope so! We have locations in Sterling Heights, St. Clair Shores, and Southgate."
		},
		{
			id: 2,
			question: "Do you cater?",
			answer: "Yes, we do! We offer catering for events and parties. We can cater to your needs and make your event a success. Give us a call to inquire in more detail"
		},
		{
			id: 3,
			question: "What kind of Mexican food do you have?",
			answer: "We offer a wide variety of Mexican food, including tacos, burritos, quesadillas, and more. We have a variety of meats and toppings to choose from, and we can make your order exactly how you want it. We also include vegetarian and halal options upon request. Make sure you try our signature Birria Tacos!"
		},
		{
			id: 4,
			question: "Where is Amigos Street Tacos located?",
			answer: "We have four locations in the Metro Deroit area: two in Sterling Heights, one in St. Clair Shores, and one in Southgate. Don't forget to place your order!"
		},

	]
	return (
		<div className="md:w-full w-2/3 mx-auto content-center items-center justify-center flex flex-col space-y-4">
			{faqs.map((faq, index) => (
				<div
					key={faq.id}
					onClick={() => toggleQuestion(faq.id)}
					className={"space-y-4 select-none bg-amigosyellow w-full p-2 rounded-xl"}
				>

					<h3 className="text-2xl font-bold hover:cursor-pointer flex items-center justify-between">
						{faq.question}
						{openQuestion === faq.id ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
					</h3>
					<p
						className={`text-lg leading-loose h-full overflow-hidden transition-all duration-300 ease-in-out ${openQuestion === faq.id ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
							}`}
					>
						{faq.answer}
					</p>
				</div>
			))
			}
		</div >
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
					img={"/images/BirriaVid.webp"}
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
					img={"/images/OldGrub.jpg"}
				/>

				<FAQAccordion />


				<Banner />

				<div className="w-full h-[40px] " />



			</div>
		</>
	);
}