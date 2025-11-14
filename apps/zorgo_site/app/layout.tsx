import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "./navbar";
import Footer from "./footer";
import AuthProvider from "@/components/auth-provider";
import { MenuStore } from "@zorgo";
import { useEffect } from "react";
import { StoreMounter } from "@/components/StoreMounter";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Zorgo",
  description: "Food and you.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html data-theme="mytheme" lang="en">
      <body className={inter.className}>
        <AuthProvider />
        <StoreMounter />
        <Navbar />
        {children}
        <Footer />
      </body>
    </html>
  );
}
