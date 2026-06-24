"use client";

import { Button } from "@headlessui/react";
import { twMerge } from "tailwind-merge";
import { Clock } from "lucide-react";

const DAYS = ["S", "M", "T", "W", "R", "F", "S"];

const TIME_INPUT_CLASS =
	"rounded-xl bg-primaryBg/60 border-2 border-transparent py-3 px-4 pl-10 text-white text-sm outline-none focus:border-faintWhite transition-colors [color-scheme:dark] w-full";

export interface CateringBriefConfig {
	day_of_week: number;
	send_hour: number;
}

interface Props {
	config: Record<string, unknown>;
	onChange: (config: Record<string, unknown>) => void;
}

export function CateringBriefConfigBody({ config, onChange }: Props) {
	const dayOfWeek = typeof config.day_of_week === "number" ? config.day_of_week : null;
	const sendHour = typeof config.send_hour === "number" ? config.send_hour : null;

	const timeValue =
		sendHour !== null ? `${String(sendHour).padStart(2, "0")}:00` : "";

	const handleDayClick = (index: number) => {
		onChange({ ...config, day_of_week: index });
	};

	const handleTimeChange = (e) => {
		const [hourStr] = e.target.value.split(":");
		const hour = parseInt(hourStr ?? "0", 10);
		if (!isNaN(hour)) {
			onChange({ ...config, send_hour: hour });
		}
	};

	return (
		<div className="flex flex-col gap-6 py-4">
			<div className="flex flex-col gap-2">
				<p className="text-sm text-white/60">Which day should the brief send?</p>
				<div className="flex gap-2">
					{DAYS.map((label, index) => (
						<Button
							key={index}
							onClick={() => handleDayClick(index)}
							className={twMerge(
								"w-10 h-10 rounded-full transition-colors font-bold text-sm",
								dayOfWeek === index
									? "bg-white text-primaryBg"
									: "bg-lighterBg/60 text-white/70 hover:bg-lighterBg hover:text-white",
							)}
						>
							{label}
						</Button>
					))}
				</div>
			</div>

			<div className="flex flex-col gap-2">
				<p className="text-sm text-white/60">What time should it send? (Eastern Time)</p>
				<div className="relative">
					<Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" />
					<input
						type="time"
						value={timeValue}
						onChange={handleTimeChange}
						className={TIME_INPUT_CLASS}
					/>
				</div>
			</div>
		</div>
	);
}
