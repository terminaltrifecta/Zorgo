import Link from "next/link";

export default function Button({ url, text }: { url: string, text: string }) {
    return (
        <Link
            href={url}
            className="inline-flex items-center justify-center rounded-sm border-2 border-fronteraBlack bg-fronteraWhite px-6 py-3 font-semibold uppercase tracking-[0.18em] text-fronteraBlack shadow-[4px_4px_0_0_#1d1d1e] transition-transform duration-200 hover:-translate-y-1"
        >
            {text}
        </Link>
    )
}
