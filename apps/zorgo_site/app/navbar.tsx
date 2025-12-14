"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
	NavigationMenu,
	NavigationMenuItem,
	NavigationMenuLink,
	NavigationMenuList,
} from "@/components/ui/navigation-menu";
import AnimatedLink from "./animatedLink";
import { Button } from "@/components/ui/button";
import { Button as ButtonIcon } from "@headlessui/react";
import { animatePageOut } from "@/utils/animation";
import {
	Sheet,
	SheetContent,
	SheetDescription,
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
	const [isMounted, setIsMounted] = React.useState(false);

	const isInitialized = AuthStore((state) => state.isInitialized);
	const loading = AuthStore((state) => state.loading);
	const user = AuthStore((state) => state.user);
	const signOut = AuthStore((state) => state.signOut);
	const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);

	React.useEffect(() => {
		setIsMounted(true);
	}, []);

	// Check if current path starts with any dashboard route
	const isDashboardPage = menuItems.some((item) =>
		path?.startsWith(item.route)
	);

	if (isDashboardPage) {
		return null; // hides the navbar on dashboard pages
	}

	const pages = [
		{ display: "POS", path: "/pos" },
		{ display: "Kiosk", path: "/kiosk" },
		{ display: "Kitchen Display", path: "kds" },
		{ display: "Contact", path: "/contact" },
	];

	function handleClick(href: string) {
		if (path !== href) {
			animatePageOut(href, router);
		}
	}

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
				<>
					{user.email && (
						<span className="hidden md:flex items-center text-sm mr-4">
							<UserCircle className="h-5 w-5 mr-2" /> {user.email}
						</span>
					)}
					<Button
						variant="outline"
						onClick={signOut}
						className="flex items-center"
					>
						<LogOut className="h-4 w-4 mr-2 md:mr-0" />{" "}
						<span className="md:hidden">Logout</span>
					</Button>
					<Button
						onClick={() => handleClick("/menu")}
						variant="outline"
						className="mr-2"
					>
						Dashboard
					</Button>
				</>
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
		<NavigationMenu className="bg-white sticky top-0 justify-between w-full flex p-2 md:px-4 md:py-2 z-50">
			<NavigationMenuList>
				<NavigationMenuItem>
					<ButtonIcon
						onClick={() => handleClick("/")}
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
				<div className="hidden md:flex ml-4">
					{pages.map((page) => {
						return (
							<NavigationMenuItem key={page.display}>
								<Button variant="ghost" onClick={() => handleClick(page.path)}>
									{page.display}
								</Button>
							</NavigationMenuItem>
						);
					})}
				</div>
			</NavigationMenuList>
			<NavigationMenuList className="hidden md:flex items-center">
				<AuthButtons />
			</NavigationMenuList>
		</NavigationMenu>
	);
}
