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
import useAuthStore from "@/stores/auth-store";
import { signInWithGoogle, signOut } from "@/lib/auth";

export default function Navbar() {
  const router = useRouter();
  const path = usePathname();
  const [isMounted, setIsMounted] = React.useState(false);

  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  const pages = [
    { display: "POS", path: "/pos" },
    { display: "Kiosk", path: "/kiosk" },
    { display: "Kitchen Display", path: "kds"},
    { display: "Contact", path: "/contact" },
  ];

  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.loading);
  const isInitialized = useAuthStore((state) => state.isInitialized);

  function handleClick(href: string) {
    if (path !== href) {
      animatePageOut(href, router);
    }
  }

  const AuthButtons = () => {
    if (!isInitialized || authLoading) {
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
            onClick={() => handleClick("/dashboard")}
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
  };

  const MobileAuthButtons = () => {
    if (!isInitialized || authLoading) {
      return (
        <Button variant="secondary" disabled className="w-full text-left">
          Loading...
        </Button>
      );
    }
    if (user) {
      return (
        <>
          {user.email && (
            <div className="flex items-center p-2 mb-2 border-b">
              <UserCircle className="h-5 w-5 mr-2" />
              <span className="text-sm truncate">{user.email}</span>
            </div>
          )}
          <Button
            variant="outline"
            onClick={signOut}
            className="w-full text-left flex items-center"
          >
            <LogOut className="h-4 w-4 mr-2" /> Logout
          </Button>
        </>
      );
    }
    return (
      <Button
        variant="secondary"
        onClick={() => {
          console.log("[Navbar] Mobile Sign in with Google button clicked");
          signInWithGoogle();
        }}
        className="w-full text-left flex items-center"
      >
        <LogIn className="h-4 w-4 mr-2" /> Sign in with Google
      </Button>
    );
  };

  return (
    <NavigationMenu className="bg-white sticky top-0 justify-between w-full flex p-2 md:px-4 md:py-2 z-50">
      <NavigationMenuList>
        <NavigationMenuItem>
          <Button
            onClick={() => handleClick("/")}
            variant="ghost"
            size="xl"
            className="text-2xl font-bold text-purple-600"
          >
            Zorgo
          </Button>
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

      <div className="md:hidden flex items-center">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon">
              {isMounted ? (
                <Menu className="h-6 w-6" />
              ) : (
                <div className="h-6 w-6" />
              )}
            </Button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle className="text-purple-600 text-xl">
                Zorgo Menu
              </SheetTitle>
            </SheetHeader>
            <div className="flex flex-col pt-4 h-full justify-between">
              <div className="flex-1 flex flex-col gap-2">
                {pages.map((page) => {
                  return (
                    <Button
                      key={page.display}
                      variant="ghost"
                      className="w-full text-left justify-start text-lg py-3"
                      onClick={() => handleClick(page.path)}
                    >
                      {page.display}
                    </Button>
                  );
                })}
                <Button
                  onClick={() => handleClick("/dashboard")}
                  variant="outline"
                  className="w-full text-left justify-start text-lg py-3 mt-2"
                >
                  Dashboard
                </Button>
              </div>
              <div className="flex flex-col gap-2 py-4 border-t">
                <MobileAuthButtons />
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </NavigationMenu>
  );
}
