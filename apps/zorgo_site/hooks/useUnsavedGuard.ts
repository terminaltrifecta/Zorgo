"use client";

import { useEffect } from "react";
import { useModalStore } from "@zorgo";

/**
 * Marks the open modal as holding unsaved edits. ModalMounter reads this before a
 * backdrop click or Escape is allowed to throw the work away — the modal has no other
 * way to intercept a dismissal it does not own.
 */
export function useUnsavedGuard(dirty: boolean) {
	const setWorkingData = useModalStore((state) => state.setWorkingData);

	useEffect(() => {
		setWorkingData({ dirty });
	}, [dirty, setWorkingData]);
}
