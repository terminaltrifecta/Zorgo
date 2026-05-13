"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CartAlt, Menu, Xmark } from "iconoir-react";
import { LocationSelector, useCart } from "@zorgo-website-core";

const NAV_LINKS = [
	{ href: "/menu", label: "Menu" },
	{ href: "/locations", label: "Locations" },
] as const;

function linkIsActive(pathname: string, href: string) {
	if (href === "/menu") {
		return pathname === "/menu" || pathname.startsWith("/menu/");
	}
	return pathname === href || pathname.startsWith(`${href}/`);
}

export default function Navbar() {
	const [menuOpen, setMenuOpen] = useState(false);
	const [cartPulse, setCartPulse] = useState(false);
	const pathname = usePathname();
	const prevItemCount = useRef<number | null>(null);
	const { itemCount } = useCart();

	const closeMenu = useCallback(() => setMenuOpen(false), []);
	const toggleMenu = useCallback(() => setMenuOpen((open) => !open), []);

	useEffect(() => {
		closeMenu();
	}, [pathname, closeMenu]);

	useEffect(() => {
		if (prevItemCount.current === null) {
			prevItemCount.current = itemCount;
			return;
		}
		if (prevItemCount.current !== itemCount) {
			prevItemCount.current = itemCount;
			setCartPulse(true);
			const t = window.setTimeout(() => setCartPulse(false), 450);
			return () => window.clearTimeout(t);
		}
	}, [itemCount]);

	useEffect(() => {
		if (menuOpen) {
			document.body.style.overflow = "hidden";
		} else {
			document.body.style.overflow = "";
		}
		return () => {
			document.body.style.overflow = "";
		};
	}, [menuOpen]);

	const linkClassDesktop = (href: string) =>
		`text-sm font-semibold uppercase tracking-[0.2em] no-underline transition-colors ${
			linkIsActive(pathname, href)
				? "text-fronteraRed-400"
				: "text-fronteraWhite/90 hover:text-fronteraGreen-400"
		}`;

	const linkClassMobile = (href: string) =>
		`block rounded-md px-3 py-3 text-base font-semibold uppercase tracking-[0.2em] no-underline transition-colors ${
			linkIsActive(pathname, href)
				? "bg-fronteraWhite/10 text-fronteraRed-400"
				: "text-fronteraWhite hover:bg-fronteraWhite/10 hover:text-fronteraGreen-400"
		}`;

	return (
		<>
			<header className="sticky top-0 z-[100] w-full border-b border-fronteraWhite/10 bg-fronteraBlack shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
				<nav
					className="mx-auto flex h-16 w-full max-w-[100vw] items-center justify-between gap-2 px-3 sm:h-[4.25rem] sm:gap-3 sm:px-4 md:h-[5.5rem] md:px-6"
					aria-label="Primary"
				>
					<Link
						href="/"
						className="relative flex shrink-0 items-center transition-transform duration-200 hover:scale-[1.03] active:scale-[0.99]"
						onClick={closeMenu}
					>
						<Image
							src="/static/assets/logo.png"
							alt="Frontera Grill home"
							width={160}
							height={160}
							className="h-10 w-auto object-contain sm:h-11 md:h-[3.35rem]"
							priority
						/>
					</Link>

					<ul className="hidden list-none items-center gap-5 p-0 md:gap-6 lg:flex">
						{NAV_LINKS.map(({ href, label }) => (
							<li key={href}>
								<Link href={href} className={linkClassDesktop(href)}>
									{label}
								</Link>
							</li>
						))}
					</ul>

					<div className="flex shrink-0 items-center gap-1 sm:gap-2 md:gap-3">
						<Link
							href="/menu"
							className="inline-flex items-center justify-center rounded-sm border-2 border-fronteraBlack bg-fronteraRed-500 px-2.5 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-fronteraWhite shadow-[2px_2px_0_0_#1d1d1e] transition-all duration-200 hover:-translate-y-0.5 hover:bg-fronteraRed-400 active:translate-y-0 sm:px-3 sm:text-xs sm:tracking-[0.18em] md:px-4 md:py-2.5 md:text-sm"
							onClick={closeMenu}
						>
							Order
						</Link>

						<div className="hidden sm:block [&_button]:rounded-md [&_button]:p-1 [&_button]:text-fronteraWhite [&_button]:transition-colors [&_button]:hover:bg-fronteraWhite/10 [&_svg]:!text-fronteraWhite">
							<LocationSelector
								classNames={{
									backdrop: "fixed inset-0 z-20 bg-black/40",
									panel:
										"z-[9999] flex w-64 flex-col rounded-2xl border border-white/15 bg-fronteraBlack p-2 shadow-lg [--anchor-gap:36px] transition data-[closed]:opacity-0 data-[enter]:duration-150 data-[leave]:duration-100",
									optionSelected: "bg-fronteraRed-500 text-fronteraWhite",
									optionUnselected:
										"text-fronteraWhite/90 hover:bg-white/10 hover:text-fronteraWhite",
									icon: "ml-2 shrink-0 text-fronteraWhite",
								}}
							/>
						</div>

						<Link
							href="/cart"
							className="relative inline-flex p-0.5 text-fronteraWhite transition-colors hover:text-fronteraRed-400 sm:p-1"
							aria-label={
								itemCount > 0 ? `Cart, ${itemCount} items` : "Cart"
							}
							onClick={closeMenu}
						>
							<CartAlt
								width={28}
								height={28}
								strokeWidth={2}
								className="sm:h-8 sm:w-8"
							/>
							{itemCount > 0 && (
								<span
									className={`absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-fronteraRed-500 px-1 text-[10px] font-bold leading-none text-fronteraWhite ring-2 ring-fronteraBlack transition-transform duration-300 ${
										cartPulse ? "scale-125" : "scale-100"
									}`}
								>
									{itemCount > 99 ? "99+" : itemCount}
								</span>
							)}
						</Link>

						<button
							type="button"
							className="inline-flex p-0.5 text-fronteraRed-500 transition-transform hover:scale-105 sm:p-1 lg:hidden"
							aria-expanded={menuOpen}
							aria-controls="frontera-mobile-nav"
							onClick={toggleMenu}
						>
							{menuOpen ? (
								<Xmark width={30} height={30} strokeWidth={2.5} />
							) : (
								<Menu width={30} height={30} strokeWidth={2.5} />
							)}
						</button>
					</div>
				</nav>
			</header>

			{menuOpen && (
				<>
					<div
						className="fixed inset-0 z-[85] bg-fronteraBlack/70 backdrop-blur-[2px] lg:hidden"
						aria-hidden
						onClick={closeMenu}
					/>
					<div
						id="frontera-mobile-nav"
						role="dialog"
						aria-modal="true"
						aria-label="Navigation menu"
						className="fixed left-0 right-0 top-16 z-[90] max-h-[min(72vh,calc(100dvh-4rem))] overflow-y-auto border-b border-fronteraWhite/10 bg-fronteraBlack px-4 py-5 shadow-lg sm:top-[4.25rem] sm:max-h-[min(72vh,calc(100dvh-4.25rem))] md:top-[5.5rem] md:max-h-[min(72vh,calc(100dvh-5.5rem))] lg:hidden"
					>
						<ul className="m-0 flex list-none flex-col gap-1 p-0">
							{NAV_LINKS.map(({ href, label }) => (
								<li key={href}>
									<Link
										href={href}
										className={linkClassMobile(href)}
										onClick={closeMenu}
									>
										{label}
									</Link>
								</li>
							))}
						</ul>
						<div className="mt-4 border-t border-fronteraWhite/10 pt-4 sm:hidden">
							<p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-fronteraWhite/50">
								Location
							</p>
							<div className="[&_button]:rounded-md [&_button]:px-2 [&_button]:py-2 [&_button]:text-fronteraWhite [&_svg]:!text-fronteraWhite">
								<LocationSelector
									classNames={{
										backdrop: "fixed inset-0 z-20 bg-black/40",
										panel:
											"z-[9999] flex w-64 flex-col rounded-2xl border border-white/15 bg-fronteraBlack p-2 shadow-lg [--anchor-gap:36px] transition data-[closed]:opacity-0 data-[enter]:duration-150 data-[leave]:duration-100",
										optionSelected: "bg-fronteraRed-500 text-fronteraWhite",
										optionUnselected:
											"text-fronteraWhite/90 hover:bg-white/10 hover:text-fronteraWhite",
										icon: "ml-2 shrink-0 text-fronteraWhite",
									}}
								/>
							</div>
						</div>
					</div>
				</>
			)}
		</>
	);
}
