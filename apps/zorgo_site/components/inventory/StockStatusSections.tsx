"use client";

import type { ReactNode } from "react";
import type { StockStatusSection } from "./stockStatusGroups";

type Props<T> = {
	sections: StockStatusSection<T>[];
	renderCard: (item: T) => ReactNode;
};

export function StockStatusSections<T>({ sections, renderCard }: Props<T>) {
	return (
		<div className="flex flex-col gap-16 w-full">
			{sections.map((section) => (
				<div className="flex flex-col gap-4 w-full" key={section.id}>
					<div className="text-2xl font-semibold tracking-tight">{section.label}</div>
					<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
						{section.items.map((item) => renderCard(item))}
					</div>
				</div>
			))}
		</div>
	);
}
