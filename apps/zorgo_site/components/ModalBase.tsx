"use client";

import { DialogTitle, Button } from "@headlessui/react";
import { useModalStore } from "@zorgo";
import { CornerDownLeft, Trash } from "lucide-react";
import { twMerge } from "tailwind-merge";

interface ModalBaseProps {
	title: string;
	description: string;
	saveLabel: string;
	onSave: () => void;
	saveDisabled?: boolean;
	onDelete?: () => void;
	/** Dark matches dashboard management modals; light is for inventory-style forms. */
	variant?: "dark" | "light";
	children: React.ReactNode;
}

export default function ModalBase({
	title,
	description,
	saveLabel,
	onSave,
	saveDisabled,
	onDelete,
	variant = "dark",
	children,
}: ModalBaseProps) {
	const stack = useModalStore((state) => state.stack);
	const goBack = useModalStore((state) => state.goBack);
	const isDark = variant === "dark";

	return (
		<>
			{/* Header */}
			<div className="relative flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-start">
				<div className="flex flex-col gap-2 sm:gap-4 pb-4 min-w-0 pr-14">
					<DialogTitle
						className={twMerge(
							"text-2xl sm:text-4xl font-bold break-words",
							isDark ? "text-white" : "text-neutral-900",
						)}
					>
						{title}
					</DialogTitle>
					<div
						className={twMerge(
							"text-sm sm:text-lg break-words",
							isDark ? "text-white/60" : "text-neutral-600",
						)}
					>
						{description}
					</div>
				</div>

				{onDelete && (
					<Button
						className="absolute right-0 top-0 p-4 h-min w-min aspect-square bg-red-500 text-white rounded-xl hover:bg-red-600 transition-colors"
						onClick={onDelete}
					>
						<Trash className="w-4 h-4" />
					</Button>
				)}
			</div>

			{/* Body */}
			<div className="flex-1 min-h-0 flex flex-col">{children}</div>

			{/* Footer */}
			<div
				className={twMerge(
					"flex gap-4 w-full pt-4 mt-6 shrink-0 border-t bg-transparent",
					isDark ? "border-white/10" : "border-neutral-200",
				)}
			>
				{stack.length > 1 && (
					<Button
						onClick={goBack}
						className={twMerge(
							"flex gap-2 justify-center items-center w-1/3 max-w-36 px-4 py-3 text-center rounded-xl transition-colors",
							isDark
								? "text-white border border-faintWhite bg-lighterBg hover:bg-lightestBg"
								: "text-neutral-800 border border-neutral-300 bg-white hover:bg-neutral-100",
						)}
					>
						Return
						<CornerDownLeft className="w-5 h-5" />
					</Button>
				)}
				<Button
					className={twMerge(
						"px-6 py-3 font-semibold text-center rounded-xl flex-1 transition-all",
						isDark
							? "bg-white text-primaryBg hover:opacity-90"
							: "text-white bg-neutral-900 hover:bg-neutral-800",
						saveDisabled &&
							(isDark
								? "opacity-50 cursor-not-allowed hover:opacity-50"
								: "opacity-50 cursor-not-allowed hover:opacity-50 hover:bg-neutral-900"),
					)}
					onClick={onSave}
					disabled={saveDisabled}
				>
					{saveLabel}
				</Button>
			</div>
		</>
	);
}
