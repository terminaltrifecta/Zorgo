import { UtensilsCrossed } from "lucide-react";

export default function DashboardLoading() {
    return (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-primaryBg">
            <div className="flex flex-col items-center gap-5">
                <UtensilsCrossed
                    className="h-6 w-6 text-white animate-pulse [animation-duration:1.8s] motion-reduce:animate-none"
                    aria-hidden="true"
                />
                <p className="text-xl font-medium text-white animate-pulse [animation-duration:1.8s] [animation-delay:120ms] motion-reduce:animate-none">
                    Getting things ready...
                </p>
            </div>
        </div>
    );
}
