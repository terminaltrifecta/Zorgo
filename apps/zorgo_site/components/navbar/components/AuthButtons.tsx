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

    const primaryPillButton =
        "text-primaryBg font-semibold text-md bg-white p-2 px-4 rounded-full hover:opacity-50 transition-all duration-200";

    if (!isInitialized || loading) {
        return (
            <button
                type="button"
                disabled
                className={cn(
                    primaryPillButton,
                    "cursor-not-allowed opacity-60 hover:opacity-60",
                )}
            >
                Loading...
            </button>
        );
    }

    if (!user) {
        return (
            <button
                type="button"
                onClick={() => {
                    signInWithGoogle();
                }}
                className={cn(primaryPillButton, "flex items-center gap-2")}
            >
                <LogIn className="h-4 w-4" /> Sign in with Google
            </button>
        );
    }

    const displayName =
        (user.user_metadata?.full_name as string | undefined) ||
        user.user_metadata?.name ||
        null;

    return (
        <div className="flex gap-2 items-center">
            <Menu>
                <MenuButton className="w-56 hidden lg:flex items-center gap-2 text-md h-9 p-1 px-3 rounded-full opacity-50 hover:opacity-100 transition-all duration-200 outline-none">
                    {user.user_metadata?.avatar_url ? (
                        <Image
                            className="rounded-full aspect-square"
                            src={user.user_metadata.avatar_url}
                            alt="Avatar"
                            width={20}
                            height={20}
                        />
                    ) : (
                        <UserCircle className="h-5 w-5 text-white/80 shrink-0" />
                    )}
                    <span className="max-w-[140px] truncate text-white/90">
                        {user.email}
                    </span>
                    <ChevronDown className="h-4 w-4 text-white shrink-0" />
                </MenuButton>
                <MenuItems
                    anchor="bottom end"
                    transition
                    className="z-50 mt-2 w-56 rounded-xl bg-primaryBg shadow-lg border border-faintWhite overflow-hidden transition data-[closed]:opacity-0 outline-none"
                >
                    <div className="px-4 py-3 border-b border-white/10">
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
                                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                                    <UserCircle className="h-5 w-5 text-white/60" />
                                </div>
                            )}
                            <div className="min-w-0 flex-1">
                                {displayName && (
                                    <p className="text-sm font-medium text-white truncate">
                                        {displayName}
                                    </p>
                                )}
                                <p className="text-sm text-white/70 truncate">
                                    {user.email}
                                </p>
                            </div>
                        </div>
                    </div>
                    <MenuItem>
                        <button
                            onClick={() =>
                                signInWithGoogle({
                                    forceAccountReselection: true,
                                })
                            }
                            className="w-full text-left px-4 py-2 text-sm text-white/90 data-[focus]:bg-white/10 transition-colors"
                        >
                            Switch account
                        </button>
                    </MenuItem>
                    <MenuItem>
                        <button
                            onClick={() => signOut()}
                            className="w-full text-left px-4 py-2 text-sm text-red-400 data-[focus]:bg-red-500/10 transition-colors"
                        >
                            Sign out
                        </button>
                    </MenuItem>
                </MenuItems>
            </Menu>

            <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className={primaryPillButton}
            >
                Dashboard
            </button>
        </div>
    );
}
