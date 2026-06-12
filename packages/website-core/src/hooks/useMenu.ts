// packages/website-core/src/hooks/useMenu.ts
"use client";
import { MenuStore } from "@zorgo/universal/store";
import type { Category, MenuItem, Rule, RuleItem, RuleComponent } from "@zorgo/universal/interfaces";
import { useMemo } from "react";
import { getDefaultVariant } from "../utils/menuUtils";

export const GYRO_BAR_PRICE_CENTS = 1499
export const GYRO_BAR_CATEGORY_ID = 231


// useMenu.ts
export const GYRO_BAR_BASE_ITEM_ID = 348   // was 498
export const GYRO_BAR_ITEM_ID = 348   // was 542 — update once you have the real item_id

// a rule group ready for ClickableField
export interface CateringRuleGroup {
	ruleId: number
	groupName: string
	minSelection: number
	maxSelection: number
	required: boolean
	// each option maps to either a rule_item or rule_component
	options: {
		value: string   // "item::{item_id}" or "component::{component_id}"
		label: string
		sublabel?: string   // upcharge if any
		upcharge: number   // cents
	}[]
}

export function useMenu() {
	const items = MenuStore(state => state.items)
	const categories = MenuStore(state => state.categories)
	const rules = MenuStore(state => state.rules)


	const nonCateringItems: MenuItem[] = useMemo(() =>
		items.filter((item: MenuItem) => {
			const category = categories.find(c => c.category_id === item.category_id)
			return category?.is_catering === null
		}),
		[items, categories])

	const cateringPerPersonItems = useMemo(() =>
		items
			.filter((item: MenuItem) => {
				const category = categories.find(c => c.category_id === item.category_id)
				return category?.is_catering === true && item.per_person === true
			})
			.map(baseItem => {
				const variant = getDefaultVariant(baseItem)
				return { ...baseItem, price_cents: variant?.price ?? null }
			}),
		[items, categories])

	const cateringAddOns = useMemo(() =>
		cateringPerPersonItems.filter(
			item => item.base_item_id !== GYRO_BAR_BASE_ITEM_ID
		),
		[cateringPerPersonItems])

	// rules attached to the gyro bar — matched by base_item_id, item_id, or category_id
	const gyroBarRules: Rule[] = useMemo(() =>
		rules.filter(rule =>
			rule.base_item_id === GYRO_BAR_BASE_ITEM_ID ||
			rule.category_id === GYRO_BAR_CATEGORY_ID ||
			rule.item_id === GYRO_BAR_ITEM_ID
		),
		[rules])

	// shape rules into ClickableField-ready groups
	const cateringRuleGroups: CateringRuleGroup[] = useMemo(() =>
		gyroBarRules.map(rule => {
			const options: CateringRuleGroup["options"] = [
				// rule_items — variant-level choices (sides, add-ons with upcharge)
				...(rule.items ?? []).map((ri: RuleItem) => ({
					value: `item::${ri.item_id}`,
					label: ri.name,
					sublabel: ri.upcharge_price > 0
						? `+$${(ri.upcharge_price / 100).toFixed(2)}`
						: undefined,
					upcharge: ri.upcharge_price,
				})),
				// rule_components — component-level choices (proteins, sauces)
				...(rule.components ?? []).map((rc: RuleComponent) => ({
					value: `component::${rc.component_id}`,
					label: rc.name,
					sublabel: rc.upcharge_price > 0
						? `+$${(rc.upcharge_price / 100).toFixed(2)}`
						: undefined,
					upcharge: rc.upcharge_price,
				})),
			]

			return {
				ruleId: rule.rule_id!,
				groupName: rule.group_name,
				minSelection: rule.min_selection,
				maxSelection: rule.max_selection ?? Infinity,
				required: rule.min_selection > 0,
				options,
			}
		}),
		[gyroBarRules])


	console.log("all rules:", rules)
	console.log("gyroBar match:", rules.filter(r =>
		r.base_item_id === GYRO_BAR_BASE_ITEM_ID ||
		r.category_id === GYRO_BAR_CATEGORY_ID ||
		r.item_id === GYRO_BAR_ITEM_ID
	))

	console.log("cateringRuleGroups:", cateringRuleGroups)

	return {
		items: nonCateringItems,
		categories,
		cateringPerPersonItems,
		cateringAddOns,
		cateringRuleGroups,
	}
}