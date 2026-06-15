// Shared shell for the two right-hand prep columns (Items + Components) so they stay visually
// consistent: same dark surface, header treatment, scroll behavior, and empty state. Each pane
// is a flex-1 column; the left border doubles as the divider between them and from the board.

'use client';

interface PrepPaneProps {
	title: string;
	emptyText: string;
	isEmpty: boolean;
	children: React.ReactNode;
}

export default function PrepPane({ title, emptyText, isEmpty, children }: PrepPaneProps) {
	return (
		<div className="flex-1 min-w-0 flex flex-col h-screen bg-darkerBg p-6 border-l border-white/5">
			<h2 className="text-xs font-semibold uppercase tracking-widest text-white/40 mb-6">
				{title}
			</h2>
			<div className="space-y-2 flex-1 overflow-y-auto">
				{children}
				{isEmpty ? <p className="text-sm text-white/40 text-center mt-8">{emptyText}</p> : null}
			</div>
		</div>
	);
}
