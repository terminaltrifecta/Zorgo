import { navigationMenuTriggerStyle } from "@/components/ui/navigation-menu";
import { animatePageOut } from "@/utils/animation";
import { NavigationMenuLink } from "@radix-ui/react-navigation-menu";
import { usePathname } from "next/navigation";
import { useRouter } from "next/navigation";
import React from "react";
import Link from "next/link";

interface props {
  href: string;
  children: any;
  className: string;
}

export default function AnimatedLink({ href, children, className }: props) {
  const router = useRouter();
  const path = usePathname();

  function handleClick() {
    if (path !== href) {
      animatePageOut(href, router);
    }
  }
  return (
    <NavigationMenuLink
      className={navigationMenuTriggerStyle()}
      onClick={handleClick}
    >
      {children}
    </NavigationMenuLink>
  );
}
