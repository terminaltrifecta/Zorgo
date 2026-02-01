"use client";
import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import {
	NavigationMenu,
	NavigationMenuItem,
	NavigationMenuList,
} from "@/components/ui/navigation-menu";
import { Button } from "@/components/ui/button";
import { Button as ButtonIcon } from "@headlessui/react";
import { animatePageOut } from "@/utils/animation";
import {
	Sheet,
	SheetClose,
	SheetContent,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "@/components/ui/sheet";
import { Menu, LogOut, UserCircle, LogIn } from "lucide-react";
import { AuthStore } from "@zorgo";
import { menuItems } from "@/components/sidebar";
import Image from "next/image";

export default function Navbar() {
	const router = useRouter();
	const path = usePathname();

	const isInitialized = AuthStore((state) => state.isInitialized);
	const loading = AuthStore((state) => state.loading);
	const user = AuthStore((state) => state.user);
	const signOut = AuthStore((state) => state.signOut);
	const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);

	// Check if current path starts with any dashboard route
	const isDashboardPage = menuItems.some((item) =>
		path?.startsWith(item.route)
	);
	const isPricingPage = path === "/pricing";

	if (isDashboardPage) {
		return null; // hides the navbar on dashboard pages
	}

	const pages = [
		{ display: "POS", path: "/pos" },
		{ display: "Kiosk", path: "/kiosk" },
		{ display: "Kitchen Display", path: "kds" },
		{ display: "Pricing", path: "/pricing" },
		{ display: "Contact", path: "/contact" },
	];

	function AuthButtons() {
		if (!isInitialized || loading) {
			return (
				<Button variant="secondary" disabled>
					Loading...
				</Button>
			);
		}
		if (user) {
			return (
				<div className="flex gap-2">
					{user.email && (
						<span className="hidden lg:flex items-center text-sm mr-4">
							<UserCircle className="h-5 w-5 mr-2" /> {user.email}
						</span>
					)}
					<Button
						variant="outline"
						onClick={signOut}
						className="items-center"
					>
						<LogOut className="h-4 w-4"/>					</Button>
					<Button
						onClick={() => router.push("/menu")}
						variant="outline"
						className="mr-2"
					>
						Dashboard
					</Button>
				</div>
			);
		}
		return (
			<Button
				variant="secondary"
				onClick={() => {
					console.log("[Navbar] Desktop Sign in with Google button clicked");
					signInWithGoogle();
				}}
				className="flex items-center"
			>
				<LogIn className="h-4 w-4 mr-2" /> Sign in with Google
			</Button>
		);
	}

	return (
		<NavigationMenu
			className={`sticky top-0 justify-between w-full flex p-2 md:px-4 md:py-2 z-50 ${
				isPricingPage
					? "bg-white border-b border-white/30"
					: "bg-white"
			}`}
		>
			<NavigationMenuList>
				<NavigationMenuItem>
					<ButtonIcon
						onClick={() => router.push("/")}
						className="px-2 my-2 hover:shadow-lg rounded-lg "
					>
						<Image
							src="/branding/zorgoLogoWhite.png"
							alt="Zorgo"
							width={128}
							height={128}
							className="w-12 h-12"
						/>
					</ButtonIcon>
				</NavigationMenuItem>
				<div className="hidden lg:flex ml-4">
					{pages.map((page) => {
						return (
							<NavigationMenuItem key={page.display}>
								<Button variant="ghost" onClick={() => router.push(page.path)}>
									{page.display}
								</Button>
							</NavigationMenuItem>
						);
					})}
				</div>
			</NavigationMenuList>
			<NavigationMenuList className="flex items-center">
				<div className="lg:hidden">
					<Sheet>
						<SheetTrigger asChild>
							<Button variant="ghost" size="icon" aria-label="Open menu">
								<Menu className="h-5 w-5" />
							</Button>
						</SheetTrigger>

						<SheetContent side="right" className="w-80 sm:w-96">
							<SheetHeader>
								<SheetTitle>Menu</SheetTitle>
							</SheetHeader>

							<div className="mt-6 flex flex-col gap-2">
								{pages.map((page) => (
									<SheetClose asChild key={page.display}>
										<Button
											variant="ghost"
											className="w-full justify-start"
											onClick={() => router.push(page.path)}
										>
											{page.display}
										</Button>
									</SheetClose>
								))}
							</div>
						</SheetContent>
					</Sheet>
				</div>

				<div className="ml-2 flex items-center">
					<AuthButtons />
				</div>
			</NavigationMenuList>
		</NavigationMenu>
	);
}
