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
import { Menu } from "lucide-react";

export default function Navbar() {
  const router = useRouter();
  const path = usePathname();
  const pages = [
    { display: "About", path: "/about" },
    { display: "Works", path: "/works" },
    { display: "Contact", path: "/contact" },
  ];

  function handleClick(href: string) {
    if (path !== href) {
      animatePageOut(href, router);
    }
  }

  return (
    <NavigationMenu className="bg-white sticky top-0 justify-between w-full flex">
      <NavigationMenuList>
        <NavigationMenuItem>
          <Button onClick={() => handleClick("/")} variant="ghost" size="xl">
            Zorgo
          </Button>
        </NavigationMenuItem>
        <div className="hidden md:flex">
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
      {/* <NavigationMenuList className="hidden md:flex">
        <Button onClick={() => handleClick("/dashboard")} variant="outline">
          Dashboard
        </Button>
        <Button variant="secondary">Sign in</Button>
      </NavigationMenuList> */}

      <Sheet>
        <SheetTrigger asChild className="md:hidden ">
          <Button variant="outline" size="icon">
            <svg
              className="h-6 w-6"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M4 12h16M4 18h16M4 6h16"
              />
            </svg>
          </Button>
        </SheetTrigger>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Menu</SheetTitle>
          </SheetHeader>

          <div className="flex flex-col p-4 h-full">
            <div className="flex-1 items-center flex flex-col gap-1">
              {pages.map((page) => {
                return (
                  <Button
                    key={page.display}
                    variant="ghost"
                    className="w-full text-center"
                    onClick={() => handleClick(page.path)}
                  >
                    {page.display}
                  </Button>
                );
              })}
            </div>

            {/* <div className="flex flex-col">
              <Button
                onClick={() => handleClick("/dashboard")}
                variant="outline"
                className="w-full text-left"
              >
                Dashboard
              </Button>
              <Button variant="secondary" className="w-full text-left">
                Sign in
              </Button>
            </div> */}
          </div>
        </SheetContent>
      </Sheet>
    </NavigationMenu>
  );
}
