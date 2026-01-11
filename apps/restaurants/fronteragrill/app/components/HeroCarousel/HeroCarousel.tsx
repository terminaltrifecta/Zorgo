"use client";

import React, { useEffect, useRef, useState } from "react";
import Carousel from "react-bootstrap/Carousel";
import { gsap } from "gsap";
import styles from "./HeroCarousel.module.css";
import Image from "next/image";

/**
 * Hook to detect if we're on a mobile-sized screen.
 */
function useIsMobile() {
	const [isMobile, setIsMobile] = useState(false);

	useEffect(() => {
		const mediaQuery = window.matchMedia("(max-width: 768px)");
		setIsMobile(mediaQuery.matches);
		const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
		mediaQuery.addEventListener("change", handler);
		return () => mediaQuery.removeEventListener("change", handler);
	}, []);

	return isMobile;
}

interface CarouselImage {
	desktopSrc: string;
	mobileSrc: string;
	alt: string;
	caption: string;
}

const carouselImages: CarouselImage[] = [
	{
		desktopSrc: "/static/assets/IMG_6049.jpg",
		mobileSrc: "/static/assets/IMG_6049.jpg",
		alt: "Delicious Food",
		caption: "Delicious Food",
	},
	{
		desktopSrc: "/static/assets/IMG_6048.jpg",
		mobileSrc: "/static/assets/IMG_6048.jpg",
		alt: "Fresh Ingredients",
		caption: "Fresh Ingredients",
	},
	{
		desktopSrc: "/static/assets/IMG_6041.jpg",
		mobileSrc: "/static/assets/IMG_6041.jpg",
		alt: "Great Atmosphere",
		caption: "Great Atmosphere",
	},
	{
		desktopSrc: "/static/assets/IMG_6047.jpg",
		mobileSrc: "/static/assets/IMG_6047.jpg",
		alt: "Authentic Taste",
		caption: "Authentic Taste",
	},
];

function HeroCarousel() {
	const isMobile = useIsMobile();
	const [mounted, setMounted] = useState(false);

	const heroRef = useRef<HTMLDivElement>(null);
	const carouselRef = useRef<HTMLDivElement>(null);
	const leftCurtainRef = useRef<HTMLDivElement>(null);
	const centerCurtainRef = useRef<HTMLDivElement>(null);
	const rightCurtainRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		setMounted(true);
	}, []);

	useEffect(() => {
		const timeline = gsap.timeline();

		gsap.set(
			[
				leftCurtainRef.current,
				centerCurtainRef.current,
				rightCurtainRef.current,
			],
			{ x: 0, opacity: 1 }
		);

		timeline
			.to(
				leftCurtainRef.current,
				{
					x: "-100%",
					duration: 0.3,
					ease: "power2.out",
				},
				0
			)
			.to(
				centerCurtainRef.current,
				{
					opacity: 0,
					duration: 0.3,
					ease: "power2.out",
				},
				0.2
			)
			.to(
				rightCurtainRef.current,
				{
					x: "100%",
					duration: 0.3,
					ease: "power2.out",
				},
				0.4
			)
			.fromTo(
				carouselRef.current,
				{ opacity: 0, scale: 0.98 },
				{ opacity: 1, scale: 1, duration: 0.3, ease: "power2.out" },
				0.5
			);

		return () => {
			timeline.kill();
		};
	}, []);

	return (
		<div ref={heroRef} className={styles.heroContainer}>
			<div ref={leftCurtainRef} className={styles.curtainLeft}></div>
			<div ref={centerCurtainRef} className={styles.curtainCenter}></div>
			<div ref={rightCurtainRef} className={styles.curtainRight}></div>

			<div ref={carouselRef} className={styles.carouselContainer}>
				<Carousel
					controls={true}
					indicators={true}
					touch={true}
					interval={3000}
					className={styles.carousel}
				>
					{carouselImages.map((image, index) => (
						<Carousel.Item key={index} className={styles.carouselItem}>
							<div className={styles.imageWrapper}>
								<Image
									className={styles.carouselImage}
									src={mounted && isMobile ? image.mobileSrc : image.desktopSrc}
									alt={image.alt}
									fill
									priority
								/>
							</div>
							<Carousel.Caption className={styles.carouselCaption}>
								<h3>{image.caption}</h3>
							</Carousel.Caption>
						</Carousel.Item>
					))}
				</Carousel>
			</div>
		</div>
	);
}

export default HeroCarousel;
