import React from "react";
import Link from "next/link";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Github, Twitter, Youtube } from "lucide-react";

export default function Footer() {
  return (
    <footer className="flex flex-col items-center gap-4 p-6 sm:p-10 bg-gray-50 dark:bg-gray-900 text-gray-800 dark:text-gray-200">
      <div className="flex flex-wrap justify-center gap-2 sm:gap-4 text-center">
        <Button variant="link" asChild>
          <Link href="/about">About Us</Link>
        </Button>
        <Button variant="link" asChild>
          <Link href="/contact">Contact</Link>
        </Button>
        <Button variant="link" asChild>
          <Link href="/privacy-policy">Privacy Policy (Zorgo App)</Link>
        </Button>
      </div>
      <Separator className="my-2 sm:my-4 w-full max-w-sm" />
      <div className="flex flex-wrap justify-center gap-2 sm:gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="#" aria-label="Twitter">
            <Twitter className="h-6 w-6" />
          </Link>
        </Button>
        <Button variant="ghost" size="icon" asChild>
          <Link href="#" aria-label="YouTube">
            <Youtube className="h-6 w-6" />
          </Link>
        </Button>
        <Button variant="ghost" size="icon" asChild>
          <Link href="#" aria-label="GitHub">
            <Github className="h-6 w-6" />
          </Link>
        </Button>
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Copyright © {new Date().getFullYear()} - All rights reserved by Zorgo
      </p>
    </footer>
  );
}
