"use client";
import Image from "next/image";
import Hero from "./components/Hero";
import { getDay, startOfWeek, getDayOfYear, formatDate } from "date-fns";
import FeaturedSection from "./components/Featured/Section";

/*

i need to get featured dishes by their item id. the card should return their name, ingredients, and image
*/



export default function Home() {
	return (
		<div className="space-y-4">
			<Hero />
			<FeaturedSection />

		</div>
	);
}