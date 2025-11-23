"use client";

import { useState, useEffect } from "react";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Pencil, Trash2, DollarSign, AlertCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { MenuItem, Rule, Category } from "@zorgo";
import { RuleEditorModal } from "./rule-editor-modal";

interface ItemModalProps {
	open: boolean; // Controls modal visibility
	setOpen: (open: boolean) => void; // Item to display details for
	item: MenuItem;
}

export function ItemModal({ open, setOpen, item }: ItemModalProps) {
	if (!item) return null;

	return (
		<>
			<Dialog open={open}>
				<DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto pt-10">
					<DialogHeader>
						<div className="flex items-start justify-between">
							<div>
								<DialogTitle className="text-2xl">{item.name}</DialogTitle>
								<Badge variant="secondary" className="mt-2">
									{categoryName}
								</Badge>
							</div>
							<Button
								variant="outline"
								size="sm"
								onClick={() => setItemEditOpen(true)}
							>
								<Pencil className="h-4 w-4 mr-2" />
								Edit Item
							</Button>
						</div>
					</DialogHeader>

					<div className="space-y-6 py-4">
						{/* Variants Section */}
						<div>
							<h3 className="font-semibold mb-3">Size & Price Options</h3>
							<div className="space-y-2">
								{item.variants.map((variant) => (
									<div
										key={variant.item_id}
										className="flex items-center justify-between p-3 bg-gray-100 rounded-lg"
									>
										<span className="font-medium">{variant.name}</span>
										<span className="flex items-center gap-1 text-lg font-semibold">
											<DollarSign className="h-4 w-4" />
											{(variant.price / 100).toFixed(2)}
										</span>
									</div>
								))}
							</div>
						</div>

						{/* Rules Section */}
						<div>
							<div className="flex items-center justify-between mb-4">
								<h3 className="font-semibold">Customization Rules</h3>
								<Button
									size="sm"
									onClick={handleAddRule}
									className="gap-2 bg-purple-600 hover:bg-purple-700"
								>
									<Plus className="h-4 w-4" />
									Add Rule
								</Button>
							</div>

							{isLoadingRules ? (
								<p className="text-sm text-muted-foreground">
									Loading rules...
								</p>
							) : rules.length === 0 ? (
								<p className="text-sm text-muted-foreground">
									No customization rules for this item yet.
								</p>
							) : (
								<div className="space-y-4">
									{rules.length > 0 && (
										<div>
											<div className="space-y-2">
												{rules.map((rule) => (
													<Card
														key={rule.rule_id}
														className="border-blue-200 bg-blue-50/50"
													>
														<CardContent className="p-4">
															<div className="flex items-start justify-between">
																<div className="flex-1">
																	<div className="flex items-center gap-2 mb-2">
																		<Badge className="bg-blue-600">
																			Item Rule
																		</Badge>
																		<span className="font-medium">
																			{rule.group_name}
																		</span>
																	</div>
																	<p className="text-sm text-muted-foreground">
																		{rule.min_selection === rule.max_selection
																			? `Choose ${rule.min_selection}`
																			: `Choose ${rule.min_selection}-${rule.max_selection}`}
																		{rule.included_quantity > 0 &&
																			` (${rule.included_quantity} free)`}
																	</p>
																</div>
																<div className="flex gap-1">
																	<Button
																		variant="ghost"
																		size="icon"
																		onClick={() => handleEditRule(rule)}
																	>
																		<Pencil className="h-4 w-4" />
																	</Button>
																	<Button
																		variant="ghost"
																		size="icon"
																		onClick={() =>
																			handleDeleteRule(rule.rule_id)
																		}
																	>
																		<Trash2 className="h-4 w-4 text-red-600" />
																	</Button>
																</div>
															</div>
														</CardContent>
													</Card>
												))}
											</div>
										</div>
									)}
								</div>
							)}
						</div>
					</div>
				</DialogContent>
			</Dialog>
		</>
	);
}
