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
	children: React.ReactNode;
}

export default function ModalBase({
	title,
	description,
	saveLabel,
	onSave,
	saveDisabled,
	onDelete,
	children,
}: ModalBaseProps) {
	const stack = useModalStore((state) => state.stack);
	const goBack = useModalStore((state) => state.goBack);

	return (
		<>
			{/* Header */}
			<div className="relative flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-start">
				<div className="flex flex-col gap-2 sm:gap-4 pb-4 min-w-0 pr-14">
					<DialogTitle className="text-2xl sm:text-4xl font-bold break-words text-neutral-900">
						{title}
					</DialogTitle>
					<div className="text-sm sm:text-lg text-neutral-600 break-words">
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
			<div className="flex gap-4 w-full pt-4 mt-6 shrink-0 border-t border-neutral-200 bg-transparent">
				{stack.length > 1 && (
					<Button
						onClick={goBack}
						className="flex gap-2 justify-center items-center w-1/3 max-w-36 px-4 py-3 text-neutral-800 text-center rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 transition-colors"
					>
						Return
						<CornerDownLeft className="w-5 h-5" />
					</Button>
				)}
				<Button
					className={twMerge(
						"px-6 py-3 font-semibold text-white text-center rounded-xl flex-1 transition-all bg-neutral-900 hover:bg-neutral-800",
						saveDisabled &&
							"opacity-50 cursor-not-allowed hover:opacity-50 hover:bg-neutral-900"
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
