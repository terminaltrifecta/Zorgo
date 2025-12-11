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
			<div className="flex justify-between">
				<div className="flex flex-col gap-4 pb-4 shrink-0">
					<DialogTitle className="text-4xl font-bold">{title}</DialogTitle>
					<div className="text-lg">{description}</div>
				</div>

				{onDelete && (
					<Button
						className="p-4 h-min w-min aspect-square bg-red-500 text-white rounded-xl"
						onClick={() => {
							onDelete();
							goBack();
						}}
					>
						<Trash className="w-4 h-4" />
					</Button>
				)}
			</div>

			{/* Body */}
			<div className="flex-1 min-h-0 flex flex-col">{children}</div>

			{/* Footer */}
			<div className="flex gap-4 w-full py-4 shrink-0 bg-white">
				{stack.length > 1 && (
					<Button
						onClick={goBack}
						className="flex gap-2 justify-center items-center w-1/3 max-w-32 p-4 text-gray-700 text-center rounded-xl bg-gray-200 hover:bg-gray-300 transition-colors"
					>
						Return
						<CornerDownLeft className="w-5 h-5" />
					</Button>
				)}
				<Button
					className={twMerge(
						"p-6 text-white text-center rounded-xl flex-1 transition-colors bg-zirple-300",
						saveDisabled && "opacity-50 cursor-not-allowed"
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
