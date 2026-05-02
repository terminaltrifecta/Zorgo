import { UtensilsCrossed } from "lucide-react";

export default function DashboardLoading() {
    return (
        <div className="fixed z-[100] w-full h-full flex items-center justify-center bg-primaryBg p-6">
            <div className="flex flex-col items-center gap-5">
                <UtensilsCrossed
                    className="h-6 w-6 text-white"
                    aria-hidden="true"
                />
                <p className="text-xl font-medium text-white">
                    Getting things ready...
                </p>
            </div>
        </div>
    );
}
