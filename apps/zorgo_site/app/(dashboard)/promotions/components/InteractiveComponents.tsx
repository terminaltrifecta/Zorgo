import { Promotion } from "@zorgo";
import PromotionCard from "./PromotionCard"
import { Menu, MenuButton, MenuItem, MenuItems, Button, } from "@headlessui/react";
import { ChevronDown, Plus, Megaphone } from "lucide-react";
import { twMerge } from "tailwind-merge";
import Image from "next/image";

export function PromotionCards({ filteredPromotions }: { filteredPromotions: Promotion[] }) {
    return (
        <>
            {filteredPromotions.length === 0 && (
                <div className="rounded-xl border border-faintWhite bg-darkerBg/60 p-5 text-white/60">
                    No promotions found. Create a promotion to get started.
                </div>
            )}

            {filteredPromotions.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* a button for each promotion */}
                    {filteredPromotions.map((promotion) => (
                        <PromotionCard key={promotion.id} promotion={promotion} />
                    ))}
                </div>
            )}
        </>
    )
}

export function SelectStatus({ selectedStatus, setSelectedStatus }: { selectedStatus: string; setSelectedStatus: (status: string) => void }) {
    return (
        <Menu>
            <MenuButton className="flex gap-2 justify-center items-center rounded-full border border-faintWhite bg-primaryBg px-5 py-3 font-semibold shadow-lg hover:border-white/70 transition-colors">
                <div className="px-1">{selectedStatus}</div>
                <ChevronDown strokeWidth={2.5} className="h-5 w-5" />
            </MenuButton>
            <MenuItems
                anchor="bottom"
                transition
                className="focus:outline-none transition bg-primaryBg text-white rounded-xl border-2 border-faintWhite shadow-xl mt-2 overflow-hidden">
                {["All", "Active", "Inactive", "Past"].map((option) => (
                    <MenuItem key={option}>
                        <button
                            onClick={() => setSelectedStatus(option)}
                            className="w-full text-left px-4 py-3 data-[focus]:bg-lighterBg data-[focus]:text-white transition-colors">
                            {option}
                        </button>
                    </MenuItem>
                ))}
            </MenuItems>
        </Menu>
    )
}

export function AddPromotionButton({ openPromotionModal }: { openPromotionModal: () => void }) {
    return (
        <Button
            onClick={() => openPromotionModal()}
            className="flex justify-center items-center gap-2 rounded-full bg-white text-primaryBg px-5 py-3 font-semibold shadow-lg transition-all hover:opacity-90">
            <Plus strokeWidth={3} className="h-5 w-5" />
            <div>Add Promotion</div>
        </Button>
    )
}

export function HeaderButtons({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-start w-full">
            {children}
        </div>
    )
}

export function SendBlastButton({ openBlastModal }: { openBlastModal: () => void }) {
    return (
        <Button
            onClick={openBlastModal}
            className="flex items-center gap-2 rounded-full border border-faintWhite bg-primaryBg px-5 py-3 font-semibold shadow-lg hover:border-white/70 transition-colors">
            <Megaphone strokeWidth={2} className="h-5 w-5" />
            <span>Send Blast</span>
        </Button>
    )
}

export function ActivatePersonalMarketer({ personalMarketerEnabled, setPersonalMarketerEnabled }: { personalMarketerEnabled: boolean; setPersonalMarketerEnabled: (enabled: boolean) => void }) {
    return (
        <SwitchButton
            state={personalMarketerEnabled}
            toggle={setPersonalMarketerEnabled}
        />
    )
}

export const SwitchButton = ({ state, toggle }: { state: boolean; toggle: any }) => {
    return (
        <div className="flex items-center gap-3">
            <div
                className="h-12 w-24 bg-lighterBg/60 rounded-3xl p-1 overflow-visible cursor-pointer border border-white/10 hover:border-faintWhite transition-colors"
                onClick={() => toggle(!state)}>
                <div
                    className={twMerge(
                        "h-10 w-10 rounded-3xl flex justify-center items-center shadow-xl transition-all",
                        state ? "bg-white ml-auto" : "bg-white/10",
                    )}>
                    {state ? (
                        <Image
                            src="/thumbs-up.png"
                            width={300}
                            height={300}
                            className="w-8 h-8"
                            alt="thumbs up"
                        />
                    ) : (
                        <p className="text-white/80 font-semibold text-sm">OFF</p>
                    )}
                </div>
            </div>

        </div>
    );
};