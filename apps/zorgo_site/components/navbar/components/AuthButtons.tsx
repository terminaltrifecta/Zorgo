import { Button } from "@/components/ui/button";
import { LogIn, UserCircle, ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import React from "react";
import { User } from "@supabase/supabase-js";
import { AuthStore } from "@zorgo/universal";
import Image from "next/image";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { cn } from "@/lib/utils";

export default function AuthButtons({
	user,
	signOut,
	signInWithGoogle,
}: {
	user: User | null;
	signOut: () => void;
	signInWithGoogle: (options?: { forceAccountReselection?: boolean }) => void;
}) {
	const router = useRouter();
	const isInitialized = AuthStore((state) => state.isInitialized);
	const loading = AuthStore((state) => state.loading);

	if (!isInitialized || loading) {
		return (
			<Button variant="secondary" disabled>
				Loading...
			</Button>
		);
	}

	if (!user) {
		return (
			<Button
				variant="secondary"
				onClick={() => {
					signInWithGoogle();
				}}
				className="flex items-center gap-2">
				<LogIn className="h-4 w-4" /> Sign in with Google
			</Button>
		);
	}

	const displayName =
		(user.user_metadata?.full_name as string | undefined) ||
		user.user_metadata?.name ||
		null;

	return (
		<div className="flex gap-2 items-center">
			<Menu>
				<MenuButton className="w-56 hidden lg:flex items-center gap-2 text-sm rounded-lg h-9 px-3 hover:bg-black/5 transition border border-transparent data-[hover]:border-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-200">
					{user.user_metadata?.avatar_url ? (
						<Image
							className="rounded-full aspect-square"
							src={user.user_metadata.avatar_url}
							alt="Avatar"
							width={20}
							height={20}
						/>
					) : (
						<UserCircle className="h-5 w-5 text-gray-500 shrink-0" />
					)}
					<span className="max-w-[140px] truncate text-gray-700">
						{user.email}
					</span>
					<ChevronDown className="h-4 w-4 text-gray-400 shrink-0" />
				</MenuButton>
				<MenuItems
					anchor="bottom end"
					transition
					className="z-50 mt-1 w-56 rounded-xl bg-white shadow-lg border border-gray-200 overflow-hidden transition data-[closed]:opacity-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-200">
					<div className="px-4 py-3 border-b border-gray-100">
						<div className="flex items-center gap-3">
							{user.user_metadata?.avatar_url ? (
								<Image
									className="rounded-full aspect-square shrink-0"
									src={user.user_metadata.avatar_url}
									alt="Avatar"
									width={32}
									height={32}
								/>
							) : (
								<div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
									<UserCircle className="h-5 w-5 text-gray-400" />
								</div>
							)}
							<div className="min-w-0 flex-1">
								{displayName && (
									<p className="text-sm font-medium text-gray-900 truncate">
										{displayName}
									</p>
								)}
								<p className="text-sm text-gray-500 truncate">{user.email}</p>
							</div>
						</div>
					</div>
					<MenuItem>
						<button
							onClick={() =>
								signInWithGoogle({ forceAccountReselection: true })
							}
							className="w-full text-left px-4 py-2 text-sm text-gray-700 data-[focus]:bg-gray-100 transition-colors">
							Switch account
						</button>
					</MenuItem>
					<MenuItem>
						<button
							onClick={() => signOut()}
							className="w-full text-left px-4 py-2 text-sm text-red-600 data-[focus]:bg-red-50 transition-colors">
							Sign out
						</button>
					</MenuItem>
				</MenuItems>
			</Menu>

			<Button
				onClick={() => router.push("/dashboard")}
				variant="outline"
				size="sm"
				className="h-9 px-4">
				Dashboard
			</Button>
		</div>
	);
}
