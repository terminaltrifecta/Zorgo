"use client";

import { useState } from "react";
import ModalBase from "./ModalBase";

interface ConfirmationModalProps {
	title: string;
	description: string;
	confirmLabel: string;
	onConfirm: () => void | Promise<void>;
}

export default function ConfirmationModal({
	title,
	description,
	confirmLabel,
	onConfirm,
}: ConfirmationModalProps) {
	const [loading, setLoading] = useState(false);

	const handleConfirm = async () => {
		setLoading(true);
		try {
			await onConfirm();
		} catch (err) {
			console.error("Confirmation action failed:", err);
		} finally {
			setLoading(false);
		}
	};

	return (
		<ModalBase
			title={title}
			description={description}
			saveLabel={loading ? "Processing..." : confirmLabel}
			onSave={handleConfirm}
			saveDisabled={loading}>
			<div />
		</ModalBase>
	);
}
