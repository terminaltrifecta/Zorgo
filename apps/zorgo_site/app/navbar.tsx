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
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import AnimatedLink from "./animatedLink";
import { Button } from "@/components/ui/button";
import { animatePageOut } from "@/utils/animation";

export default function Navbar() {
  const router = useRouter();
  const path = usePathname();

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

        <NavigationMenuItem>
          <AnimatedLink href="/about">About</AnimatedLink>
        </NavigationMenuItem>

        <NavigationMenuItem>
          <AnimatedLink href="/about">Contact</AnimatedLink>
        </NavigationMenuItem>
        <NavigationMenuItem>
          <AnimatedLink href="/about">Works</AnimatedLink>
        </NavigationMenuItem>
      </NavigationMenuList>
      <NavigationMenuList>
        <Button onClick={() => handleClick("/dashboard")} variant="outline">
          Dashboard
        </Button>
        <Button variant="secondary">Sign in</Button>
      </NavigationMenuList>
    </NavigationMenu>
  );
}

const ListItem = React.forwardRef<
  React.ElementRef<"a">,
  React.ComponentPropsWithoutRef<"a">
>(({ className, title, children, ...props }, ref) => {
  return (
    <li>
      <NavigationMenuLink asChild>
        <a
          ref={ref}
          className={cn(
            "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground",
            className
          )}
          {...props}
        >
          <div className="text-sm font-medium leading-none">{title}</div>
          <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
            {children}
          </p>
        </a>
      </NavigationMenuLink>
    </li>
  );
});
ListItem.displayName = "ListItem";
