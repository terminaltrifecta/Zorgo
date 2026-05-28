import { Star } from "lucide-react";
import { HeaderButtons, AddPromotionButton, SelectStatus, SendBlastButton, ActivatePersonalMarketer } from "../InteractiveComponents";
import { openPromotionModal, openBlastModal } from "@/components/ModalMounter";

// this can be abstracted to work for all pages soon
// ideally it takes in react children and an array of props
// for each tab the user can go to
export default function Header({
    pageState,
    setTab,
    selectedStatus,
    setSelectedStatus,
    personalMarketerEnabled,
    setPersonalMarketerEnabled
}: {
    pageState: "promotions" | "personalMarketer";
    setTab: (tab: "promotions" | "personalMarketer") => void;
    selectedStatus: string;
    setSelectedStatus: (status: string) => void;
    personalMarketerEnabled: boolean;
    setPersonalMarketerEnabled: (enabled: boolean) => void;
}) {
    const headerContent: Record<"promotions" | "personalMarketer", { title: string; description: string }> = {
        promotions: {
            title: "Manage Promotions",
            description: "Create promotions, schedule discounts, and configure Personal Marketer.",
        },
        personalMarketer: {
            title: "Personal Marketer",
            description: "Automatically send promotional messages to your customers.",
        },
    };


    return (
        <div className="flex justify-between flex-col gap-4">
            <div className="flex flex-col gap-2">
                <div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
                    <Star className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
                    <div className="flex w-full items-center justify-between">
                        <div>
                            {headerContent[pageState].title}

                        </div>

                        <div className="text-right text-[25px] text-white/40
						hover:text-white cursor-pointer
						select-none
						"
                            onClick={() => setTab(pageState === "promotions" ? "personalMarketer" : "promotions")}
                        >
                            {headerContent[pageState === "promotions" ? "personalMarketer" : "promotions"].title} &rarr;
                        </div>

                    </div>

                </div>
                <div className="text-white/60">
                    {headerContent[pageState].description}
                </div>
            </div>

            <HeaderButtons>
                {pageState === "promotions" && (
                    <>
                        <AddPromotionButton openPromotionModal={openPromotionModal} />
                        {/* 
                        this doesnt work and i dont want to fix it rn
                        <SelectStatus selectedStatus={selectedStatus} setSelectedStatus={setSelectedStatus} />
                        */}
                    </>
                )}
                {pageState === "personalMarketer" && (
                    <>
                        <SendBlastButton openBlastModal={openBlastModal} />
                        <ActivatePersonalMarketer personalMarketerEnabled={personalMarketerEnabled} setPersonalMarketerEnabled={setPersonalMarketerEnabled} />
                    </>
                )}
            </HeaderButtons>

        </div>
    )

}
