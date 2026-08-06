import React from "react";
import Link from "next/link";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Github, Twitter, Youtube } from "lucide-react";

export default function Footer() {
    return (
        <footer className="flex flex-col items-center gap-4 p-6 sm:p-10 bg-primaryBg text-white">
            <div className="flex flex-wrap justify-center gap-2 sm:gap-4 text-center">
                <Link
                    className="opacity-75 hover:opacity-100 transition-opacity duration-200 underline"
                    href="/contact"
                >
                    Contact
                </Link>

                <Link
                    className="opacity-75 hover:opacity-100 transition-opacity duration-200 underline"
                    href="/privacy-policy"
                >
                    Privacy Policy (Zorgo App)
                </Link>

                <Link
                    className="opacity-75 hover:opacity-100 transition-opacity duration-200 underline"
                    href="/tc"
                >
                    SMS Terms &amp; Conditions
                </Link>
            </div>
            <Separator className="my-2 sm:my-4 w-full max-w-sm opacity-20" />
            <p className="text-sm opacity-50">
                Copyright © {new Date().getFullYear()} - All rights reserved by
                Zorgo
            </p>
        </footer>
    );
}
