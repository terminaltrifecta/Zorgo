import { animatePageOut } from "@/utils/animation";
import { usePathname } from "next/navigation";
import { useRouter } from "next/navigation";
import React from "react";

interface props {
  href: string;
  label: string;
}

export default function AnimatedLink({ href, label }: props) {
  const router = useRouter();
  const path = usePathname();

  function handleClick() {
    if (path !== href) {
      animatePageOut(href, router);
    }
  }
  return (
    <div className="h-full text-center items-center flex" onClick={handleClick}>
      {label}
    </div>
  );
}
