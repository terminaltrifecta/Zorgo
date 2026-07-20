import { ReactNode } from "react";

export function Page({ children }: { children: ReactNode }) {
    return (
        <div className="flex min-h-screen w-full flex-col gap-8 bg-primaryBg px-4 py-6 text-white sm:px-6 lg:px-8">
            {children}
        </div>
    );
}
