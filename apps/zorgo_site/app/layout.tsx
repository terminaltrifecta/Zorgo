import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "@/lib/log";
import "./globals.css";
import RootShell from "./RootShell";
import { StoreMounter } from "@/components/StoreMounter";
import { ModalMounter } from "@/components/ModalMounter";
import { twMerge } from "tailwind-merge";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
    title: "Zorgo",
    description:
        "Magic meets restaurants. The single ecosystem that manages all technology your restaurant needs to be elite. Manage your restaurant or learn more about Zorgo products here.",
    icons: {
        icon: "/branding/zurger-icon.png",
        shortcut: "/branding/zurger-icon.png",
        apple: "/branding/zurger-icon.png",
    },
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html data-theme="mytheme" lang="en">
            <body
                className={twMerge(inter.className, "bg-darkerBg text-white")}
            >
                <StoreMounter />
                <ModalMounter />
                <RootShell>{children}</RootShell>
            </body>
        </html>
    );
}
