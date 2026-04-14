import { openPromotionModal } from "@/components/ModalMounter";
import { Promotion } from "@zorgo/universal";
import { formatDate, formatRelative, parse } from "date-fns";
import React from "react";
import { renderDiscount } from "../utils";
import { twMerge } from "tailwind-merge";

export default function PromotionCard({ promotion }: { promotion: Promotion }) {
    const days = ["S", "M", "T", "W", "R", "F", "S"];

    return (
        <button
            type="button"
            className="group rounded-2xl bg-lighterBg border-2 border-transparent p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left whitespace-normal transition-all hover:border-faintWhite hover:-translate-y-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20"
            key={promotion.id}
            onClick={() => openPromotionModal(promotion.id)}
        >
            {/* left side */}
            <div className="flex flex-col gap-2 align-middle w-full min-w-0">
                <div className="flex flex-wrap items-center gap-4 min-w-0">
                    <div className="text-xl sm:text-2xl font-semibold tracking-tight text-white break-words leading-tight min-w-0">
                        {promotion.name}
                    </div>

                    {/* promo code */}
                    {promotion.promo_code && (
                        <div className="items-center flex break-all rounded-xl bg-white px-3 py-1 text-sm font-semibold text-primaryBg">
                            Code: {promotion.promo_code}
                        </div>
                    )}
                </div>

                {/* description */}
                {promotion.description && (
                    <div className="text-white/60 break-words">
                        {promotion.description}
                    </div>
                )}

                {/* start date and end date */}
                {promotion.start_date && promotion.end_date && (
                    <div className="text-white/60 break-words">
                        {"From "}

                        {formatRelative(promotion.start_date, new Date())}
                        {" until "}
                        {formatRelative(promotion.end_date, new Date())}
                        {"."}
                    </div>
                )}

                {/* when its active during the week */}
                {promotion.schedule_details_json?.days &&
                    promotion.schedule_details_json.days.length > 0 && (
                        <div className="flex gap-1">
                            {days.map((day, index) => {
                                const isActive =
                                    promotion.schedule_details_json.days?.includes(
                                        index,
                                    );
                                return (
                                    <div
                                        className={twMerge(
                                            "rounded-full w-8 h-8 flex items-center justify-center text-md font-semibold text-white",
                                            isActive ? "" : "opacity-25",
                                        )}
                                        key={index}
                                    >
                                        {day}
                                    </div>
                                );
                            })}
                        </div>
                    )}

                {/* shows the times */}
                <div className="flex gap-2 flex-row flex-wrap">
                    {promotion.schedule_details_json?.start_time && (
                        <div className="text-white/60 break-words">
                            {"From " +
                                formatDate(
                                    parse(
                                        promotion.schedule_details_json
                                            .start_time,
                                        "HH:mm",
                                        new Date(),
                                    ),
                                    "h:mm a",
                                )}
                        </div>
                    )}
                    {promotion.schedule_details_json?.end_time && (
                        <div className="text-white/60 break-words">
                            {" until " +
                                formatDate(
                                    parse(
                                        promotion.schedule_details_json
                                            .end_time,
                                        "HH:mm",
                                        new Date(),
                                    ),
                                    "h:mm a",
                                )}
                        </div>
                    )}
                </div>
            </div>

            {/* right side (Discount & condition) */}
            <div className="flex flex-col gap-2 items-start sm:items-end w-full min-w-0">
                <div className="text-white font-semibold text-2xl">
                    {renderDiscount(promotion)}
                </div>

                {/* minimum condition */}
                {promotion.min_purchase_amount && (
                    <div className="text-white/60 break-words">
                        For purchases over $
                        {promotion.min_purchase_amount / 100}
                    </div>
                )}
                <div className="text-white/60 break-words">
                    {promotion.discount_target_type ?? "All items"}
                </div>
            </div>
        </button>
    );
}
