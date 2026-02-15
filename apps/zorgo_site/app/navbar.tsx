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
import {
	Sheet,
	SheetClose,
	SheetContent,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "@/components/ui/sheet";
import {
	Menu,
	LogOut,
	UserCircle,
	LogIn,
	Monitor,
	TabletSmartphone,
	LayoutGrid,
	ChevronDown,
} from "lucide-react";
import { AuthStore } from "@zorgo";
import { menuItems } from "@/components/sidebar";
import Image from "next/image";

const products = [
	{
		name: "POS",
		path: "/pos",
		icon: Monitor,
		description: "Point of Sale",
	},
	{
		name: "Kiosk",
		path: "/kiosk",
		icon: TabletSmartphone,
		description: "Self-Ordering",
	},
	{
		name: "Kitchen Display",
		path: "/kds",
		icon: LayoutGrid,
		description: "Back of House",
	},
];

const navPages = [
	{ display: "Pricing", path: "/pricing" },
	{ display: "Contact", path: "/contact" },
];

export default function Navbar() {
	const router = useRouter();
	const path = usePathname();
	const [dropdownOpen, setDropdownOpen] = React.useState(false);
	const dropdownTimeout = React.useRef<NodeJS.Timeout | null>(null);

	const isInitialized = AuthStore((state) => state.isInitialized);
	const loading = AuthStore((state) => state.loading);
	const user = AuthStore((state) => state.user);
	const signOut = AuthStore((state) => state.signOut);
	const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);

	const isDashboardPage = menuItems.some((item) =>
		path?.startsWith(item.route)
	);
	const isPricingPage = path === "/pricing";

	if (isDashboardPage) {
		return null;
	}

	const handleDropdownEnter = () => {
		if (dropdownTimeout.current) clearTimeout(dropdownTimeout.current);
		setDropdownOpen(true);
	};

	const handleDropdownLeave = () => {
		dropdownTimeout.current = setTimeout(() => {
			setDropdownOpen(false);
		}, 150);
	};

	// All pages for mobile sheet
	const allMobilePages = [
		...products.map((p) => ({ display: p.name, path: p.path })),
		...navPages,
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
						<LogOut className="h-4 w-4" />
					</Button>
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
				<div className="hidden lg:flex ml-4 items-center">
					{/* Products dropdown */}
					<div
						className="relative"
						onMouseEnter={handleDropdownEnter}
						onMouseLeave={handleDropdownLeave}
					>
						<button
							type="button"
							className="inline-flex items-center gap-1 h-9 px-4 py-2 text-sm font-medium rounded-md transition-colors hover:bg-accent hover:text-accent-foreground"
						>
							Products
							<ChevronDown
								className={`h-3.5 w-3.5 transition-transform duration-200 ${
									dropdownOpen ? "rotate-180" : ""
								}`}
							/>
						</button>

						{/* Dropdown panel */}
						<div
							className={`absolute top-full left-0 pt-2 transition-all duration-200 ${
								dropdownOpen
									? "opacity-100 translate-y-0 pointer-events-auto"
									: "opacity-0 -translate-y-1 pointer-events-none"
							}`}
						>
							<div className="w-64 bg-white rounded-xl shadow-[0_8px_30px_rgba(0,0,0,0.08)] border border-fontColor/[0.06] p-2">
								{products.map((product) => {
									const Icon = product.icon;
									return (
										<button
											key={product.name}
											type="button"
											onClick={() => {
												router.push(product.path);
												setDropdownOpen(false);
											}}
											className="w-full flex items-center gap-3.5 px-3 py-3 rounded-lg transition-colors duration-150 group hover:bg-zirple-200/[0.08]"
										>
											<div className="flex items-center justify-center w-9 h-9 rounded-lg bg-fontColor/[0.04] group-hover:bg-zirple-200/[0.12] transition-colors duration-150">
												<Icon className="h-4.5 w-4.5 text-fontColor/40 group-hover:text-zirple-200 transition-colors duration-150" />
											</div>
											<div className="text-left">
												<p className="text-sm font-semibold text-fontColor/80 group-hover:text-fontColor transition-colors duration-150">
													{product.name}
												</p>
												<p className="text-xs text-fontColor/40">
													{product.description}
												</p>
											</div>
										</button>
									);
								})}
							</div>
						</div>
					</div>

					{/* Other nav items */}
					{navPages.map((page) => (
						<NavigationMenuItem key={page.display}>
							<Button variant="ghost" onClick={() => router.push(page.path)}>
								{page.display}
							</Button>
						</NavigationMenuItem>
					))}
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
								{allMobilePages.map((page) => (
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
