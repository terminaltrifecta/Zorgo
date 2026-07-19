"use client";
import { useModal } from "@zorgo/next";
import TestCard from "./components/TestCard";

export default function Home() {
    const { open } = useModal();

    return (
        <div className="flex flex-col items-center gap-8 py-16">
            <TestCard />
            <button
                onClick={() => open("EXAMPLE_MODAL", { title: "Hello from a modal" })}
                className="rounded-lg bg-primary px-8 p-3 text-xl font-bold text-primary-foreground shadow-md transition-opacity duration-300 hover:opacity-50"
            >
                Open a modal
            </button>
        </div>
    );
}
