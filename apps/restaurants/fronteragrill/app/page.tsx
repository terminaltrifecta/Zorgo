"use client";

import Image from "next/image";
import styles from "./page.module.css";
import HeroCarousel from "./components/HeroCarousel/HeroCarousel";
import Tab from "./components/Tab/Tab";
import CardTab from "./components/CardTab/CardTab";
import { useEffect } from "react";
import { MenuStore, LocationStore } from "@zorgo";

export default function Home() {
	

	return (
		<>
			<div className="d-grid gap-3">
				<HeroCarousel />
				<Tab
					text="Authentic culinary genius."
					textRight="true"
					img="/static/assets/IMG_6048.jpg"
				/>
				<Tab
					text="No car? no worries. We're on all major delivery platforms."
					textRight="false"
					img="/static/assets/IMG_6046.jpg"
				/>
				<CardTab
					img1="/static/assets/IMG_6049.jpg"
					hdr1="Cake"
					img2="/static/assets/IMG_6050.jpg"
					hdr2="Quesadilla"
					img3="/static/assets/IMG_6042.jpg"
					hdr3="Soup"
				/>
				<Tab
					text="Love what you see? Take everything home with our quick carry-out."
					textRight="false"
					img="/static/assets/IMG_6041.jpg"
				/>
			</div>
		</>
	);
}
