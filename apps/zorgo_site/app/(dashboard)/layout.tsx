"use client";

import Sidebar from "@/components/sidebar";
import React from "react";

export default function DashboardLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<Sidebar>
			<div className="p-8">{children}</div>
		</Sidebar>
	);
}
